#!/usr/bin/env bash
# ===========================================================================
# run-container.sh
# Build, tag, and/or push TelemetryFlow Docker images.
#
# Usage:
#   ./run-container.sh [options]
#
# Options:
#   -b, --build <target>   Build target: frontend, backend, or all (default: all)
#   -t, --tag <version>    Override version tag (default: 2.6.0)
#   -sha, --sha <hash>    Build from a specific git commit (short or full hash,
#                          tag, or anything rev-parse accepts) using a temporary
#                          detached worktree — the current working tree and the
#                          ongoing development on this branch are NEVER touched.
#                          Only :<version>-<commit> and :<commit> tags are
#                          produced; :latest / :<version> / :demo-* stay on the
#                          current build.
#   -p, --push <target>    Push only (skip build): frontend, backend, or all
#   -c, --complete         Complete: build, tag, and push all (backend + frontend)
#   -n, --no-cache         Build without Docker cache
#   -h, --help             Show help
#
# Examples:
#   ./run-container.sh                        # Build both, tag only
#   ./run-container.sh -b backend             # Build backend only
#   ./run-container.sh -b frontend -t 2.6.0   # Build frontend, custom tag
#   ./run-container.sh -p all                 # Push both (no build)
#   ./run-container.sh -p backend             # Push backend only
#   ./run-container.sh -b backend -p backend  # Build backend + push
#   ./run-container.sh -c                     # Build, tag, push everything
#   ./run-container.sh -c -t 2.6.0            # Complete with custom tag
#   ./run-container.sh -b backend -n          # Build backend without Docker cache
#   ./run-container.sh -sha abc1234 -b backend  # Rebuild a specific commit (worktree)
#
# Images:
#   backend  → telemetryflow/telemetryflow-uptime
#   frontend → telemetryflow/telemetryflow-uptime-viz
#
# Tags generated per image:
#   :latest, :<version>, :<version>-<commit>, :<commit>[-dirty], :demo-<YYYYMMDD>
# The bare :<commit> tag is the immutable per-build identity — it survives version
# bumps and never moves (dirty builds get :<commit>-dirty so the clean alias is
# never overwritten). The :<version> tag (e.g. 2.6.0) stays the release identity.
#
# With -sha <hash>, images are built from that commit inside a temporary detached
# git worktree: only :<version>-<commit> and :<commit> are tagged/pushed, so a
# historical rebuild can never clobber the current :latest / :<version> / :demo-*
# and never disturbs uncommitted work on the branch.
# ===========================================================================
set -euo pipefail

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
IMAGE_PLATFORM="telemetryflow/telemetryflow-uptime"
IMAGE_VIZ="telemetryflow/telemetryflow-uptime-viz"
VERSION="2.6.0"
COMMIT=$(git rev-parse --short HEAD)
COMMIT_FULL=$(git rev-parse HEAD)
GIT_BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "detached")
GIT_DIRTY=$(test -n "$(git status --porcelain 2>/dev/null)" && echo "-dirty" || echo "")
YYYYMMDD=$(date +"%Y%m%d")

# Immutable per-build identity: the bare short commit hash. A dirty working tree
# appends -dirty so the clean per-commit alias is never overwritten by a local
# dev build on the same branch.
HASH_TAG="${COMMIT}${GIT_DIRTY}"

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
header() { echo -e "\n$1\n----------------------------------------------------------"; }

# Print which git commit this build is producing (SHOWN in the build output).
show_build_commit() {
  echo ""
  echo "  ── Git provenance ─────────────────────────────────────"
  echo "     commit : ${COMMIT}${GIT_DIRTY}  (${COMMIT_FULL})"
  echo "     branch : ${GIT_BRANCH}"
  echo "     tag    : ${VERSION}-${COMMIT}"
  echo "     hash   : ${HASH_TAG}  (immutable per-build)"
  $IS_COMMIT_BUILD && echo "     mode   : specific-commit build (temporary worktree)"
  [ -n "${GIT_DIRTY}" ] && echo "     WARNING: working tree has uncommitted changes (-dirty)"
  echo "  ───────────────────────────────────────────────────────"
  echo ""
}

usage() {
  cat <<EOF
Usage: $0 [options]

Options:
  -b, --build <target>   Build target: frontend, backend, or all (default: all)
  -t, --tag <version>    Override version tag (default: ${VERSION})
  -sha, --sha <hash>    Build from a specific git commit via a temporary
                         worktree (current working tree untouched; only
                         :<version>-<commit> and :<commit> tags are produced)
  -p, --push <target>    Push only (skip build): frontend, backend, or all
  -c, --complete         Complete: build, tag, and push all (backend + frontend)
  -n, --no-cache         Build without Docker cache
  -h, --help             Show this help

Examples:
  $0                        # Build both, tag only
  $0 -b backend             # Build backend only
  $0 -b frontend -t 2.6.0   # Build frontend, custom tag
  $0 -p all                 # Push both (no build)
  $0 -p backend             # Push backend only
  $0 -b backend -p backend  # Build backend + push
  $0 -c                     # Build, tag, push everything
  $0 -c -t 2.6.0            # Complete with custom tag
  $0 -b backend -n          # Build backend without Docker cache
EOF
  exit 0
}

validate_target() {
  local target=$1
  local flag=$2
  case $target in
    frontend|backend|all) ;;
    *) echo "Error: invalid ${flag} target '${target}'. Use frontend, backend, or all."; exit 1 ;;
  esac
}

# ---------------------------------------------------------------------------
# Specific-commit build (-sha) — temporary detached worktree
# ---------------------------------------------------------------------------
# Building an arbitrary historical commit must never disturb the current
# development flow: the main working tree (including uncommitted changes,
# node_modules, build artifacts) stays exactly as it is. We materialize the
# target commit in a throw-away `git worktree add --detach`, build there, and
# remove it afterwards.
ARG_SHA=""
IS_COMMIT_BUILD=false
BUILD_CTX="."
WORKTREE_DIR=""

setup_commit_vars() {
  local resolved
  resolved=$(git rev-parse --verify --quiet "${ARG_SHA}^{commit}") || {
    echo "Error: commit '${ARG_SHA}' not found in this repository."
    exit 1
  }
  IS_COMMIT_BUILD=true
  COMMIT_FULL="$resolved"
  COMMIT=$(git rev-parse --short "$COMMIT_FULL")
  GIT_BRANCH="detached@${COMMIT}"
  GIT_DIRTY=""        # a worktree checkout is always clean
  HASH_TAG="$COMMIT"  # immutable alias for the target commit
}

enter_worktree() {
  WORKTREE_DIR=$(mktemp -d "${TMPDIR:-/tmp}/tfo-build-${COMMIT}-XXXXXX")
  git worktree add --detach "$WORKTREE_DIR" "$COMMIT_FULL"
  BUILD_CTX="$WORKTREE_DIR"
  echo "  worktree: ${WORKTREE_DIR}  (@${COMMIT})"
  (cd "$BUILD_CTX" && pnpm install --frozen-lockfile)
}

cleanup_commit_build() {
  if [[ -n "$WORKTREE_DIR" && -d "$WORKTREE_DIR" ]]; then
    git worktree remove --force "$WORKTREE_DIR" || true
    git worktree prune || true
    echo "  worktree removed: ${WORKTREE_DIR}"
  fi
}
trap cleanup_commit_build EXIT

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
build_backend() {
  header "Building backend..."
  show_build_commit
  (
    cd "$BUILD_CTX"
    pnpm build:backend
    if $NO_CACHE; then
      pnpm docker:build:backend:clean
    else
      pnpm docker:build:backend
    fi
  )
}

build_frontend() {
  header "Building frontend..."
  show_build_commit
  (
    cd "$BUILD_CTX"
    pnpm build:frontend
    if $NO_CACHE; then
      pnpm docker:build:frontend:clean
    else
      pnpm docker:build:frontend
    fi
  )
}

# ---------------------------------------------------------------------------
# Tag — in specific-commit mode only the immutable identity tags are created,
# so :latest / :<version> / :demo-* keep pointing at the current build.
# ---------------------------------------------------------------------------
tag_image() {
  local image=$1
  local label=$2

  header "Tagging ${label}..."
  if $IS_COMMIT_BUILD; then
    docker tag "${image}:latest" "${image}:${VERSION}-${COMMIT}"
    docker tag "${image}:latest" "${image}:${HASH_TAG}"
    return 0
  fi
  docker tag "${image}:latest" "${image}:${VERSION}"
  docker tag "${image}:latest" "${image}:${VERSION}-${COMMIT}"
  docker tag "${image}:latest" "${image}:${HASH_TAG}"
  docker tag "${image}:latest" "${image}:demo-${YYYYMMDD}"
}

# ---------------------------------------------------------------------------
# Push
# ---------------------------------------------------------------------------
push_image() {
  local image=$1
  local label=$2

  header "Pushing ${label}..."
  if $IS_COMMIT_BUILD; then
    docker push "${image}:${VERSION}-${COMMIT}"
    docker push "${image}:${HASH_TAG}"
    return 0
  fi
  docker push "${image}:latest"
  docker push "${image}:${VERSION}"
  docker push "${image}:${VERSION}-${COMMIT}"
  docker push "${image}:${HASH_TAG}"
  docker push "${image}:demo-${YYYYMMDD}"
}

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------
print_summary() {
  local image=$1
  local label=$2
  local action=$3

  echo "  [${label}] ${action}"
  if $IS_COMMIT_BUILD; then
    echo "  ${image}:${VERSION}-${COMMIT}"
    echo "  ${image}:${HASH_TAG}   (commit-hash build @${COMMIT})"
    return 0
  fi
  echo "  ${image}:latest"
  echo "  ${image}:${VERSION}"
  echo "  ${image}:${VERSION}-${COMMIT}"
  echo "  ${image}:${HASH_TAG}   (commit-hash build)"
  echo "  ${image}:demo-${YYYYMMDD}"
}

# ---------------------------------------------------------------------------
# Parse args
# ---------------------------------------------------------------------------
BUILD_TARGET=""
PUSH_TARGET=""
DO_COMPLETE=false
NO_CACHE=false

while [[ $# -gt 0 ]]; do
  case $1 in
    -b|--build)     BUILD_TARGET="$2"; shift 2 ;;
    -t|--tag)       VERSION="$2";      shift 2 ;;
    -sha|--sha)
      if [[ -z "${2:-}" || "${2:-}" == -* ]]; then
        echo "Error: -sha/--sha requires a commit hash argument."
        exit 1
      fi
      ARG_SHA="$2"; shift 2 ;;
    -p|--push)      PUSH_TARGET="$2";  shift 2 ;;
    -c|--complete)  DO_COMPLETE=true;   shift   ;;
    -n|--no-cache)  NO_CACHE=true;      shift   ;;
    -h|--help)      usage ;;
    *) echo "Unknown option: $1"; usage ;;
  esac
done

# --complete overrides: build all + push all
if $DO_COMPLETE; then
  BUILD_TARGET="all"
  PUSH_TARGET="all"
fi

# Default: build all if no flags given
if [[ -z "$BUILD_TARGET" && -z "$PUSH_TARGET" ]]; then
  BUILD_TARGET="all"
fi

# Validate targets
[[ -n "$BUILD_TARGET" ]] && validate_target "$BUILD_TARGET" "--build"
[[ -n "$PUSH_TARGET" ]]  && validate_target "$PUSH_TARGET" "--push"

# ---------------------------------------------------------------------------
# Execute — Specific-commit mode setup (before any build)
# ---------------------------------------------------------------------------
if [[ -n "$ARG_SHA" ]]; then
  setup_commit_vars
fi

# ---------------------------------------------------------------------------
# Execute — Build & Tag
# ---------------------------------------------------------------------------
if [[ -n "$BUILD_TARGET" ]]; then
  [[ -n "$ARG_SHA" ]] && enter_worktree
  case $BUILD_TARGET in
    backend)
      build_backend
      tag_image "$IMAGE_PLATFORM" "Backend"
      ;;
    frontend)
      build_frontend
      tag_image "$IMAGE_VIZ" "Frontend"
      ;;
    all)
      build_backend
      build_frontend
      tag_image "$IMAGE_PLATFORM" "Backend"
      tag_image "$IMAGE_VIZ" "Frontend"
      ;;
  esac
fi

# ---------------------------------------------------------------------------
# Execute — Push
# ---------------------------------------------------------------------------
if [[ -n "$PUSH_TARGET" ]]; then
  case $PUSH_TARGET in
    backend)  push_image "$IMAGE_PLATFORM" "Backend" ;;
    frontend) push_image "$IMAGE_VIZ" "Frontend" ;;
    all)
      push_image "$IMAGE_PLATFORM" "Backend"
      push_image "$IMAGE_VIZ" "Frontend"
      ;;
  esac
fi

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------
header "Done."
if [[ -n "$BUILD_TARGET" ]]; then
  case $BUILD_TARGET in
    backend)  print_summary "$IMAGE_PLATFORM" "Backend" "built+tagged" ;;
    frontend) print_summary "$IMAGE_VIZ" "Frontend" "built+tagged" ;;
    all)
      print_summary "$IMAGE_PLATFORM" "Backend" "built+tagged"
      echo ""
      print_summary "$IMAGE_VIZ" "Frontend" "built+tagged"
      ;;
  esac
fi
if [[ -n "$PUSH_TARGET" ]]; then
  case $PUSH_TARGET in
    backend)  print_summary "$IMAGE_PLATFORM" "Backend" "pushed" ;;
    frontend) print_summary "$IMAGE_VIZ" "Frontend" "pushed" ;;
    all)
      echo ""
      print_summary "$IMAGE_PLATFORM" "Backend" "pushed"
      echo ""
      print_summary "$IMAGE_VIZ" "Frontend" "pushed"
      ;;
  esac
fi
