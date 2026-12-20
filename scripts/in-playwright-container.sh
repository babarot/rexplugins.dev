#!/bin/sh
# Runs a command in the Playwright container that CI uses, so screenshots
# match wherever they are taken. node_modules lives in a volume of its own:
# the container needs Linux builds of the native packages.
#
# Usage: scripts/in-playwright-container.sh <command> [args...]
set -eu

cd "$(dirname "$0")/.."
version=$(node -p 'require("@playwright/test/package.json").version')

exec docker run --rm --init --ipc=host \
  -v "$PWD":/work \
  -v rexplugins-node-modules:/work/node_modules \
  -w /work \
  -e CI \
  "mcr.microsoft.com/playwright:v$version-noble" \
  sh -c 'npm ci --no-audit --no-fund --loglevel=error && exec "$@"' sh "$@"
