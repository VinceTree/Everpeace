#!/usr/bin/env bash
set -euo pipefail
repo="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
cd -- "$repo"
# Git Bash uses the installed Windows Node and keyring. WSL must use its own
# checkout/dependencies and credentials; do not mix Windows node_modules with it.
exec "${NODE:-node}" --import tsx scripts/benchmark/memory-suite.mjs "$@"
