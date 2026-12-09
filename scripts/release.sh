#!/usr/bin/env bash
# Release what has gathered on main to users.
#
# main collects merged work and reaches nobody. release is the branch Vercel serves at ilositelen.app. A release bumps
# CACHE in sw.js once, which is what shows users the Update banner, and then moves release forward to main.
#
#   scripts/release.sh
#
# It lists what is waiting and offers the next step, so a release is two runs:
#   1. it opens the pull request that bumps CACHE on main (main only takes pull requests); merge it
#   2. it moves release to main, after asking
# Run 1 is skipped when a merged change has bumped CACHE already.
#
# An urgent fix that cannot wait for the rest: branch from release, bump CACHE there, open the pull request against
# release, and afterwards merge release into main with a merge commit (not a squash), so release stays behind main.
set -euo pipefail

command -v gh >/dev/null || { echo "This needs the GitHub CLI (gh)." >&2; exit 1; }
cd "$(git rev-parse --show-toplevel)"
git fetch --quiet origin main release

main=$(git rev-parse origin/main)
live=$(git rev-parse origin/release)

# The number in sw.js's CACHE name at a commit.
cache_of() { git show "$1:sw.js" | sed -n 's/^const CACHE = "ilo-sitelen-v\([0-9][0-9]*\)";.*$/\1/p'; }
ask() { local answer=""; read -r -p "$1 [y/N] " answer || true; [[ "$answer" == [yY]* ]]; }

live_v=$(cache_of "$live")
main_v=$(cache_of "$main")
[[ -n "$live_v" && -n "$main_v" ]] || { echo "Could not read CACHE from sw.js on main or release." >&2; exit 1; }

if [[ "$main" == "$live" ]]; then
  echo "Nothing to release: users have everything on main (v$live_v)."
  exit 0
fi

if ! git merge-base --is-ancestor "$live" "$main"; then
  echo "release has changes that main lacks:" >&2
  git log --format='  %s' "$main..$live" >&2
  echo "Open a pull request from release into main and merge it with a merge commit (not a squash), then run this again." >&2
  exit 1
fi

changes=$(git log --first-parent --reverse --format='- %s' "$live..$main")
count=$(printf '%s\n' "$changes" | wc -l | tr -d ' ')
echo "Users have v$live_v. Waiting on main ($count):"
printf '%s\n' "$changes" | sed 's/^/  /'
echo

if (( main_v <= live_v )); then
  next=$((live_v + 1))
  branch="release-v$next"
  open=$(gh pr list --head "$branch" --base main --state open --json url --jq '.[0].url // empty')
  if [[ -n "$open" ]]; then
    echo "The bump to v$next is waiting to be merged: $open"
    echo "Merge it, then run this again."
    exit 0
  fi
  ask "main still says v$main_v, so users would see no Update banner. Open the pull request that bumps it to v$next?" || exit 0

  # The bump as a commit on top of main, made without a checkout: this working tree and its branch are left alone.
  blob=$(git show "$main:sw.js" \
    | sed "s/^const CACHE = \"ilo-sitelen-v$main_v\";/const CACHE = \"ilo-sitelen-v$next\";/" \
    | git hash-object -w --stdin)
  scratch=$(mktemp -d)
  trap 'rm -rf "$scratch"' EXIT
  tree=$(
    export GIT_INDEX_FILE="$scratch/index"
    git read-tree "$main"
    git update-index --cacheinfo "100644,$blob,sw.js"
    git write-tree
  )
  commit=$(git commit-tree "$tree" -p "$main" -m "Release v$next")
  [[ "$(cache_of "$commit")" == "$next" ]] || { echo "The bump did not take; sw.js's CACHE line is not as expected." >&2; exit 1; }

  git push --quiet origin "$commit:refs/heads/$branch" || {
    echo "Could not push $branch. If an old branch of that name is left on GitHub, delete it and run this again." >&2
    exit 1
  }
  url=$(gh pr create --base main --head "$branch" --title "Release v$next" \
    --body "Bumps the service worker cache to v$next, so that users are offered these changes in one update:

$changes")
  echo "Opened $url"
  echo "Merge it, then run this again."
  exit 0
fi

ask "Release these to users as v$main_v?" || exit 0
# A plain push only moves release forward, and to the commit listed above, not to whatever main has become since.
git push --quiet origin "$main:refs/heads/release"
echo "release is at $(git rev-parse --short "$main"). Vercel deploys it to ilositelen.app; check that a production deployment appears."
