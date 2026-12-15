#!/usr/bin/env bash
# Lefthook pre-commit hook: run ESLint on staged TS/TSX files, from inside the
# workspace package that owns them (each package has its own type-aware
# eslint.config.js). Files in packages without an ESLint config are skipped.
set -euo pipefail

[[ $# -gt 0 ]] || exit 0

# Workspace packages are apps/<name> and packages/<name> (pnpm-workspace.yaml).
packages="$(printf '%s\n' "$@" | grep -E '^(apps|packages)/[^/]+/' | cut -d/ -f1-2 | sort -u || true)"

status=0
for pkg in $packages; do
  [[ -f "$pkg/eslint.config.js" ]] || continue
  files=()
  for f in "$@"; do
    [[ "$f" == "$pkg/"* ]] && files+=("${f#"$pkg"/}")
  done
  printf 'eslint (%s): %s file(s)\n' "$pkg" "${#files[@]}"
  (cd "$pkg" && pnpm exec eslint --max-warnings=0 -- "${files[@]}") || status=1
done
exit "$status"
