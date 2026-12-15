#!/usr/bin/env bash
# Lefthook pre-push hook. Git passes one line per pushed ref on stdin:
#   <local ref> <local sha> <remote ref> <remote sha>
# Every remote branch being updated must follow the branch rules, so pushes to
# main/develop are blocked whichever local branch you are on. Deleting a
# feature branch on the remote (after its PR merged) is allowed.
# GitHub rulesets are the real enforcement; this hook just fails fast locally.
set -euo pipefail

readonly ZERO_SHA_RE='^0+$'
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
checked=0

while read -r _local_ref local_sha remote_ref _remote_sha; do
  [[ "$remote_ref" == refs/heads/* ]] || continue   # tags etc. are not branches
  branch="${remote_ref#refs/heads/}"
  checked=$((checked + 1))

  if [[ "$local_sha" =~ $ZERO_SHA_RE ]]; then
    if [[ "$branch" == "main" || "$branch" == "develop" ]]; then
      printf 'Branch rule failed: never delete %s.\n' "$branch" >&2
      exit 1
    fi
    continue
  fi

  "$script_dir/check-branch.sh" "$branch"
done

# Nothing on stdin (e.g. run by hand): fall back to the current branch.
if [[ "$checked" -eq 0 ]]; then
  "$script_dir/check-branch.sh" "$(git rev-parse --abbrev-ref HEAD)"
fi
