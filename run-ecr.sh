#!/usr/bin/env bash
# ===========================================================================
# run-ecr.sh
# Build, tag, and/or push TelemetryFlow Docker images.
#
# Usage:
#   ./run-ecr.sh [options]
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
#   ./run-ecr.sh                        # Build both, tag only
#   ./run-ecr.sh -b backend             # Build backend only
#   ./run-ecr.sh -b frontend -t 2.6.0   # Build frontend, custom tag
#   ./run-ecr.sh -p all                 # Push both (no build)
#   ./run-ecr.sh -p backend             # Push backend only
#   ./run-ecr.sh -b backend -p backend  # Build backend + push
#   ./run-ecr.sh -c                     # Build, tag, push everything
#   ./run-ecr.sh -c -t 2.6.0            # Complete with custom tag
#   ./run-ecr.sh -b backend -n          # Build backend without Docker cache
#   ./run-ecr.sh -sha abc1234 -b backend  # Rebuild a specific commit (worktree)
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
export AWS_REGION="${AWS_REGION:-}"
export AWS_ACCOUNT_ID="${AWS_ACCOUNT_ID:-}"
export IMAGE_UPTIME="telemetryflow/telemetryflow-uptime"
export IMAGE_UPTIME_VIZ="telemetryflow/telemetryflow-uptime-viz"

export ECR_PATH_IMAGE="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
ECR_UPTIME_PATH="${ECR_PATH_IMAGE}/${IMAGE_UPTIME}"
ECR_UPTIME_VIZ_PATH="${ECR_PATH_IMAGE}/${IMAGE_UPTIME_VIZ}"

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

# OCI provenance labels baked into every image so the running container reports
# exactly which git commit it was built from (docker inspect / kubectl).
GIT_LABELS=(
  --label "org.opencontainers.image.revision=${COMMIT_FULL}"
  --label "com.telemetryflow.git.commit=${COMMIT}${GIT_DIRTY}"
  --label "com.telemetryflow.git.branch=${GIT_BRANCH}"
)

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

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
header() { echo -e "\n$1\n----------------------------------------------------------"; }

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
  $0                        # Build both, tag only (ECR paths)
  $0 -b backend             # Build backend only
  $0 -b frontend -t 2.6.0   # Build frontend, custom tag
  $0 -p all                 # Push both (no build)
  $0 -p backend             # Push backend only
  $0 -b backend -p backend  # Build backend + push
  $0 -c                     # Build, tag, push everything
  $0 -c -t 2.6.0            # Complete with custom tag
  $0 -b backend -n          # Build backend without Docker cache

Images:
  backend  → ${ECR_UPTIME_PATH}
  frontend → ${ECR_UPTIME_VIZ_PATH}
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
# Login ECR
# ---------------------------------------------------------------------------
ECR_LOGGED_IN=false

login_ecr() {
  if $ECR_LOGGED_IN; then
    return 0
  fi
  echo "============="
  echo "  Login ECR  "
  echo "  ${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
  echo "============="
  PASSWORD=$(aws ecr get-login-password --region "$AWS_REGION")
  echo "$PASSWORD" | docker login --username AWS --password-stdin "${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
  ECR_LOGGED_IN=true
  echo '- DONE -'
  echo ''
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
  # Re-bake provenance labels for the TARGET commit (not HEAD).
  GIT_LABELS=(
    --label "org.opencontainers.image.revision=${COMMIT_FULL}"
    --label "com.telemetryflow.git.commit=${COMMIT}"
    --label "com.telemetryflow.git.branch=${GIT_BRANCH}"
  )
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
# Build — docker directly so the cache mode is explicit (default: WITH cache,
# matching the cache-friendly Dockerfiles; -n adds --no-cache). Each build also
# tags its image onto the ECR path so the version tags land on the ECR name.
# ---------------------------------------------------------------------------
docker_build_flags() {
  if $NO_CACHE; then
    echo "--no-cache"
  else
    echo ""
  fi
}

build_backend() {
  header "Building backend..."
  show_build_commit
  (
    cd "$BUILD_CTX"
    pnpm build:backend
    # shellcheck disable=SC2046
    docker build -f Dockerfile.backend $(docker_build_flags) "${GIT_LABELS[@]}" -t "${IMAGE_UPTIME}:latest" .
  )
  # A specific-commit rebuild must not move the ECR :latest pointer.
  $IS_COMMIT_BUILD || docker tag "${IMAGE_UPTIME}:latest" "${ECR_UPTIME_PATH}:latest"
}

build_frontend() {
  header "Building frontend..."
  show_build_commit
  (
    cd "$BUILD_CTX"
    pnpm build:frontend
    # shellcheck disable=SC2046
    NODE_ENV=production docker build -f Dockerfile.frontend $(docker_build_flags) "${GIT_LABELS[@]}" -t "${IMAGE_UPTIME_VIZ}:latest" .
  )
  $IS_COMMIT_BUILD || docker tag "${IMAGE_UPTIME_VIZ}:latest" "${ECR_UPTIME_VIZ_PATH}:latest"
}

# ---------------------------------------------------------------------------
# Tag — in specific-commit mode only the immutable identity tags are created,
# so :latest / :<version> / :demo-* keep pointing at the current build.
# ---------------------------------------------------------------------------
tag_image() {
  local src_image=$1
  local image=$2
  local label=$3

  header "Tagging ${label}..."
  if $IS_COMMIT_BUILD; then
    docker tag "${src_image}:latest" "${image}:${VERSION}-${COMMIT}"
    docker tag "${src_image}:latest" "${image}:${HASH_TAG}"
    return 0
  fi
  docker tag "${src_image}:latest" "${image}:${VERSION}"
  docker tag "${src_image}:latest" "${image}:${VERSION}-${COMMIT}"
  docker tag "${src_image}:latest" "${image}:${HASH_TAG}"
  docker tag "${src_image}:latest" "${image}:demo-${YYYYMMDD}"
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
# Execute — Build & Tag (ECR login first: the build retags onto ECR paths)
# ---------------------------------------------------------------------------
if [[ -n "$BUILD_TARGET" ]]; then
  login_ecr
  [[ -n "$ARG_SHA" ]] && enter_worktree
  case $BUILD_TARGET in
    backend)
      build_backend
      tag_image "${IMAGE_UPTIME}" "${ECR_UPTIME_PATH}" "Platform"
      ;;
    frontend)
      build_frontend
      tag_image "${IMAGE_UPTIME_VIZ}" "${ECR_UPTIME_VIZ_PATH}" "Viz"
      ;;
    all)
      build_backend
      build_frontend
      tag_image "${IMAGE_UPTIME}" "${ECR_UPTIME_PATH}" "Platform"
      tag_image "${IMAGE_UPTIME_VIZ}" "${ECR_UPTIME_VIZ_PATH}" "Viz"
      ;;
  esac
fi

# ---------------------------------------------------------------------------
# Execute — Push (login here too, so push-only runs authenticate first)
# ---------------------------------------------------------------------------
if [[ -n "$PUSH_TARGET" ]]; then
  login_ecr
  case $PUSH_TARGET in
    backend)  push_image "$ECR_UPTIME_PATH" "Platform" ;;
    frontend) push_image "$ECR_UPTIME_VIZ_PATH" "Viz" ;;
    all)
      push_image "$ECR_UPTIME_PATH" "Platform"
      push_image "$ECR_UPTIME_VIZ_PATH" "Viz"
      ;;
  esac
fi

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------
header "Done."
if [[ -n "$BUILD_TARGET" ]]; then
  case $BUILD_TARGET in
    backend)  print_summary "$ECR_UPTIME_PATH" "Platform" "built+tagged" ;;
    frontend) print_summary "$ECR_UPTIME_VIZ_PATH" "Viz" "built+tagged" ;;
    all)
      print_summary "$ECR_UPTIME_PATH" "Platform" "built+tagged"
      echo ""
      print_summary "$ECR_UPTIME_VIZ_PATH" "Viz" "built+tagged"
      ;;
  esac
fi
if [[ -n "$PUSH_TARGET" ]]; then
  case $PUSH_TARGET in
    backend)  print_summary "$ECR_UPTIME_PATH" "Platform" "pushed" ;;
    frontend) print_summary "$ECR_UPTIME_VIZ_PATH" "Viz" "pushed" ;;
    all)
      echo ""
      print_summary "$ECR_UPTIME_PATH" "Platform" "pushed"
      echo ""
      print_summary "$ECR_UPTIME_VIZ_PATH" "Viz" "pushed"
      ;;
  esac
fi
