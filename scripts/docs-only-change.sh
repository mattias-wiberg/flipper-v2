#!/usr/bin/env sh
# Exits 0 when every file changed between <base> and <head> is Markdown.
# Exits non-zero otherwise, including when git cannot diff the two commits,
# so callers fall back to running the full checks or build.
# Usage: scripts/docs-only-change.sh <base> [head]
git diff --quiet --no-renames "$1" "${2:-HEAD}" -- . ':(exclude)*.md'
