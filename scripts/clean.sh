#!/usr/bin/env bash
# =============================================================================
# clean.sh — Repo hygiene: remove build output, caches, deps & compiled files.
#
# All targets are gitignored, regenerable artifacts. Safe by default:
#   - Default run removes BUILD + CACHE only (keeps node_modules).
#   - node_modules and compiled binaries are OPT-IN (--deps / --bin / --all).
#   - Never touches source, .env*, .git, or anything git-tracked.
#
# Usage:
#   scripts/clean.sh                 # build output + caches (dist, .turbo, tsbuildinfo, coverage, .vite, *.cache)
#   scripts/clean.sh --deps          # + all node_modules (you must reinstall: pnpm install)
#   scripts/clean.sh --bin           # + compiled binaries (bin/, *.o, *.out, *.test)
#   scripts/clean.sh --all           # build + cache + deps + bin
#   scripts/clean.sh --dry-run       # show what WOULD be removed + sizes, delete nothing
#   scripts/clean.sh --all -y        # skip the confirmation prompt
#
# Flags:
#   --deps           also remove node_modules
#   --bin            also remove compiled binaries (bin dirs + *.o/*.out/*.test/*.exe)
#   --all            build + cache + deps + bin
#   -n, --dry-run    list targets and sizes only; make no changes
#   -y, --yes        do not prompt for confirmation
#   -h, --help       this help
# =============================================================================
set -euo pipefail

# ── Resolve repo root (containment guard: never operate outside it) ──────────
ROOT="$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel 2>/dev/null || true)"
if [ -z "$ROOT" ]; then
  echo "clean.sh: not inside a git repository — refusing to run." >&2
  exit 1
fi
cd "$ROOT"

# ── Options ──────────────────────────────────────────────────────────────────
DO_DEPS=0
DO_BIN=0
DRY_RUN=0
ASSUME_YES=0

print_help() { sed -n '2,32p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

while [ $# -gt 0 ]; do
  case "$1" in
    --deps)         DO_DEPS=1 ;;
    --bin)          DO_BIN=1 ;;
    --all)          DO_DEPS=1; DO_BIN=1 ;;
    -n|--dry-run)   DRY_RUN=1 ;;
    -y|--yes)       ASSUME_YES=1 ;;
    -h|--help)      print_help; exit 0 ;;
    *) echo "clean.sh: unknown option '$1' (see --help)" >&2; exit 2 ;;
  esac
  shift
done

# ── Human-readable size of a path list (portable du) ─────────────────────────
human_size() { # reads NUL-delimited paths on stdin → prints total human size
  local total=0 sz
  while IFS= read -r -d '' p; do
    sz=$(du -sk "$p" 2>/dev/null | awk '{print $1}')
    total=$(( total + ${sz:-0} ))
  done
  # KiB → human
  awk -v k="$total" 'BEGIN{
    split("KiB MiB GiB TiB",u," "); i=1; s=k;
    while (s>=1024 && i<4){ s/=1024; i++ }
    printf "%.1f %s", s, u[i]
  }'
}

# ── Collect targets for one category into a NUL-delimited temp file ──────────
# Always prune .git and (unless removing them) node_modules to avoid descending.
collect() { # $1=outfile ; remaining args = find predicates
  local out="$1"; shift
  # -prune .git always; prune node_modules unless DO_DEPS (so we don't scan into it)
  local prune=( -name .git -o -type d -name node_modules )
  if [ "$DO_DEPS" -eq 1 ]; then prune=( -name .git ); fi
  find . \( "${prune[@]}" \) -prune -o \( "$@" \) -print0 >>"$out" 2>/dev/null || true
}

TMP="$(mktemp)"; : >"$TMP"
trap 'rm -f "$TMP"' EXIT

# BUILD output
collect "$TMP" -type d \( -name dist -o -name coverage -o -name .nyc_output \)
collect "$TMP" -type f -name '*.tsbuildinfo'
# CACHE
collect "$TMP" -type d \( -name .turbo -o -name .vite -o -name .cache -o -name .parcel-cache \)
collect "$TMP" -type f \( -name '.eslintcache' -o -name '.stylelintcache' \)

# DEPS (opt-in): top-level node_modules only (prune handled separately below)
if [ "$DO_DEPS" -eq 1 ]; then
  # find node_modules dirs but don't descend into nested ones (report each top-most)
  find . -name .git -prune -o -type d -name node_modules -prune -print0 >>"$TMP" 2>/dev/null || true
fi

# BIN / compiled (opt-in)
if [ "$DO_BIN" -eq 1 ]; then
  collect "$TMP" -type f \( -name '*.o' -o -name '*.out' -o -name '*.test' -o -name '*.exe' \)
  # Only bin/ dirs that are NOT git-tracked (compiled output), skip node_modules/.bin
  while IFS= read -r -d '' d; do
    case "$d" in */node_modules/*) continue ;; esac
    if ! git ls-files --error-unmatch "$d" >/dev/null 2>&1; then
      printf '%s\0' "$d" >>"$TMP"
    fi
  done < <(find . -name .git -prune -o -type d -name bin -print0 2>/dev/null)
fi

# ── Nothing to do? ───────────────────────────────────────────────────────────
if [ ! -s "$TMP" ]; then
  echo "✓ Already clean — no build/cache$([ "$DO_DEPS" -eq 1 ] && echo "/deps")$([ "$DO_BIN" -eq 1 ] && echo "/bin") artifacts found."
  exit 0
fi

COUNT=$(tr -cd '\0' <"$TMP" | wc -c | tr -d ' ')
SIZE=$(human_size <"$TMP")

echo "Repo: $ROOT"
echo "Categories: build cache$([ "$DO_DEPS" -eq 1 ] && echo ' deps')$([ "$DO_BIN" -eq 1 ] && echo ' bin')"
echo "Targets: $COUNT paths  ·  ~$SIZE reclaimable"
echo "----------------------------------------------------------------------"
# Show a preview (paths relative to root), sorted, capped
tr '\0' '\n' <"$TMP" | sed "s|^\./||" | sort | head -60
[ "$COUNT" -gt 60 ] && echo "... and $(( COUNT - 60 )) more"
echo "----------------------------------------------------------------------"

if [ "$DRY_RUN" -eq 1 ]; then
  echo "(dry-run) Nothing deleted. Re-run without --dry-run to remove."
  exit 0
fi

if [ "$ASSUME_YES" -ne 1 ]; then
  printf "Delete these %s paths (~%s)? [y/N] " "$COUNT" "$SIZE"
  read -r reply
  case "$reply" in [yY]|[yY][eE][sS]) ;; *) echo "Aborted."; exit 0 ;; esac
fi

# ── Delete ───────────────────────────────────────────────────────────────────
DELETED=0
while IFS= read -r -d '' p; do
  rm -rf "$p" && DELETED=$(( DELETED + 1 ))
done <"$TMP"

echo "✓ Removed $DELETED paths · ~$SIZE reclaimed."
if [ "$DO_DEPS" -eq 1 ]; then
  echo "  node_modules removed — run 'pnpm install' before building again."
fi
