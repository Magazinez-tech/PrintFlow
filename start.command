#!/bin/bash
set -e
cd "$(dirname "$0")"
if [ -x "$PWD/.tools/node/bin/node" ]; then
  export PATH="$PWD/.tools/node/bin:$PATH"
fi
if ! command -v node >/dev/null 2>&1; then
  echo "Please install Node.js 22.12+ or Node.js 24 LTS, then run this file again."
  exit 1
fi
if [ ! -d node_modules ]; then
  npm ci
fi
exec npm run dev
