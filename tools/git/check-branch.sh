#!/usr/bin/env bash
# Branch naming rules (docs/architecture.md D18/D20). One source of truth for
# both the CI `validate` job and the local Lefthook pre-push hook.
#
# Usage: check-branch.sh <branch> [target]
#   target = develop  feat/che-<n>-<desc>, or dependabot/* (CI only)
#   target = main     develop, or hotfix/che-<n>-<desc>
#   no target         (pre-push) feat/... or hotfix/...; never main/develop
set -euo pipefail

readonly FEAT_RE='^feat/che-[0-9]+-[a-z0-9]+(-[a-z0-9]+)*$'
readonly HOTFIX_RE='^hotfix/che-[0-9]+-[a-z0-9-]+$'
readonly DEPENDABOT_RE='^dependabot/'

branch="${1:?usage: check-branch.sh <branch> [target]}"
target="${2:-}"

fail() {
  printf 'Branch rule failed: %s\n' "$1" >&2
  exit 1
}

case "$target" in
  develop)
    [[ "$branch" =~ $FEAT_RE || "$branch" =~ $DEPENDABOT_RE ]] ||
      fail "PRs into develop must come from feat/che-<ticket>-<kebab-description> (lowercase id), got '$branch'. Example: feat/che-123-import-capitec-statement"
    ;;
  main)
    [[ "$branch" == "develop" || "$branch" =~ $HOTFIX_RE ]] ||
      fail "PRs into main must come from develop (a release PR) or hotfix/che-<ticket>-<description>, got '$branch'."
    ;;
  "")
    if [[ "$branch" == "main" || "$branch" == "develop" ]]; then
      fail "do not push to '$branch' directly. Open a pull request (feat/* -> develop, develop -> main)."
    fi
    [[ "$branch" =~ $FEAT_RE || "$branch" =~ $HOTFIX_RE ]] ||
      fail "'$branch' is not a valid branch name. Use feat/che-<ticket>-<kebab-description> (e.g. feat/che-123-import-capitec-statement) or hotfix/che-<ticket>-<description>."
    ;;
  *)
    fail "unknown target branch '$target' (expected develop or main)."
    ;;
esac

printf 'Branch OK: %s%s\n' "$branch" "${target:+ -> $target}"
