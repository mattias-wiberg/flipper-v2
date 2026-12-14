#!/usr/bin/env sh
# Vercel Ignored Build Step: exit 0 skips the build, anything else builds.
# Compares against the last successful deployment of this branch. On a branch's
# first deployment there is none, so it compares against the merge base with
# main instead; if that cannot be found (fetch or shallow history fails), it builds.
base="$VERCEL_GIT_PREVIOUS_SHA"
if [ -z "$base" ]; then
  git fetch --quiet --depth=50 origin main && base=$(git merge-base HEAD FETCH_HEAD) || exit 1
fi
exec sh scripts/docs-only-change.sh "$base" HEAD
