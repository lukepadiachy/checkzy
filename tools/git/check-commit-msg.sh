#!/usr/bin/env bash
# Lefthook commit-msg hook: the subject must start with the Jira ticket id
# ("CHE-123: what changed"). Git's own Merge/Revert subjects and
# fixup!/squash!/amend! commits (for `git rebase --autosquash`) are allowed.
set -euo pipefail

readonly MSG_RE='^(CHE-[0-9]+: [^ ]|Merge |Revert |fixup! |squash! |amend! )'

msg_file="${1:?usage: check-commit-msg.sh <commit-msg-file>}"
# First line that is not a git comment.
subject="$(grep -v '^#' "$msg_file" | head -n 1 || true)"

if [[ ! "$subject" =~ $MSG_RE ]]; then
  {
    printf 'Commit message rejected: "%s"\n' "$subject"
    printf 'Start the subject with the uppercase ticket id, a colon and a space:\n'
    printf '  CHE-123: parse Capitec transaction rows\n'
  } >&2
  exit 1
fi
