#!/usr/bin/env bash
#
# format-docs.sh — auto-discover + autoformat Markdown docs via Prettier.
#
# Effective CLI for keeping docs/ (and any Markdown tree) consistently formatted:
# tables aligned, list markers normalized, trailing whitespace stripped, a single
# final newline, blank-line collapsing — the same Prettier pass the editor hook uses.
#
# USAGE
#   scripts/format-docs.sh [options] [PATH ...]
#
#   PATH ...        One or more files or directories to format. Default: docs
#
# OPTIONS
#   -c, --check     Check only — report files that are NOT formatted and exit 1
#                   (no writes). Use in CI / pre-commit.
#   -a, --all       Include archived docs (docs/_archive/) — excluded by default.
#   -d, --depth N   Max directory depth to auto-discover (default 6 ≈ 5 folder
#                   levels + the file). Increase for deeper trees.
#   -q, --quiet     Only print the summary line.
#   -h, --help      Show this help.
#
# EXAMPLES
#   scripts/format-docs.sh                 # format all docs/ (skips _archive)
#   scripts/format-docs.sh --check         # CI: fail if any doc is unformatted
#   scripts/format-docs.sh -d 8 docs       # deeper discovery
#   scripts/format-docs.sh README.md docs backend/src/modules/**/README.md
#
set -euo pipefail

# ── Locate the repo root (script lives in scripts/) ──────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

# ── Defaults ─────────────────────────────────────────────────────────────────
CHECK=0
INCLUDE_ARCHIVE=0
DEPTH=6
QUIET=0
declare -a TARGETS=()

usage() { sed -n '2,40p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

# ── Parse args ───────────────────────────────────────────────────────────────
while [ $# -gt 0 ]; do
  case "$1" in
    -c|--check)   CHECK=1 ;;
    -a|--all)     INCLUDE_ARCHIVE=1 ;;
    -q|--quiet)   QUIET=1 ;;
    -d|--depth)   DEPTH="${2:?--depth needs a number}"; shift ;;
    -h|--help)    usage; exit 0 ;;
    --)           shift; while [ $# -gt 0 ]; do TARGETS+=("$1"); shift; done; break ;;
    -*)           echo "Unknown option: $1" >&2; usage; exit 2 ;;
    *)            TARGETS+=("$1") ;;
  esac
  shift
done
[ ${#TARGETS[@]} -eq 0 ] && TARGETS=("docs")

# ── Resolve Prettier (pnpm store first, then pnpm exec, then npx) ─────────────
PRETTIER_CJS=""
for cand in \
  "$REPO_ROOT"/node_modules/.pnpm/prettier@*/node_modules/prettier/bin/prettier.cjs \
  "$REPO_ROOT"/node_modules/prettier/bin/prettier.cjs; do
  [ -f "$cand" ] && { PRETTIER_CJS="$cand"; break; }
done
run_prettier() {
  if [ -n "$PRETTIER_CJS" ]; then
    node "$PRETTIER_CJS" "$@"
  elif command -v pnpm >/dev/null 2>&1 && pnpm exec prettier --version >/dev/null 2>&1; then
    pnpm exec prettier "$@"
  elif command -v npx >/dev/null 2>&1; then
    npx --no-install prettier "$@"
  else
    echo "ERROR: Prettier not found (looked in node_modules/.pnpm, pnpm exec, npx)." >&2
    echo "       Install it: pnpm add -Dw prettier" >&2
    exit 3
  fi
}

# ── Discover Markdown files ──────────────────────────────────────────────────
declare -a FILES=()
while IFS= read -r f; do FILES+=("$f"); done < <(
  {
    EXCL=( -not -path '*/node_modules/*' )
    [ "$INCLUDE_ARCHIVE" -eq 0 ] && EXCL+=( -not -path '*/_archive/*' )
    for t in "${TARGETS[@]}"; do
      if [ -f "$t" ]; then
        case "$t" in *.md|*.markdown) echo "$t";; esac
      elif [ -d "$t" ]; then
        find "$t" -maxdepth "$DEPTH" -type f \
          \( -name '*.md' -o -name '*.markdown' \) "${EXCL[@]}" 2>/dev/null
      fi
    done
  } | sort -u
)

if [ ${#FILES[@]} -eq 0 ]; then
  echo "No Markdown files found under: ${TARGETS[*]} (depth ${DEPTH})."
  exit 0
fi

# ── Prettier options: markdown parser, preserve prose wrapping ───────────────
PRETTIER_OPTS=(--parser markdown --prose-wrap preserve)

# ── Run ──────────────────────────────────────────────────────────────────────
if [ "$CHECK" -eq 1 ]; then
  [ "$QUIET" -eq 1 ] || echo "Checking ${#FILES[@]} Markdown file(s) (depth ${DEPTH})…"
  if run_prettier "${PRETTIER_OPTS[@]}" --check "${FILES[@]}"; then
    echo "✓ All ${#FILES[@]} file(s) are formatted."
  else
    echo "✗ Some files are NOT formatted — run: scripts/format-docs.sh ${TARGETS[*]}" >&2
    exit 1
  fi
else
  [ "$QUIET" -eq 1 ] || echo "Formatting ${#FILES[@]} Markdown file(s) (depth ${DEPTH})…"
  run_prettier "${PRETTIER_OPTS[@]}" --write $( [ "$QUIET" -eq 1 ] && echo --log-level warn ) "${FILES[@]}"
  echo "✓ Formatted ${#FILES[@]} Markdown file(s) under: ${TARGETS[*]}"
fi
