#!/bin/bash
set -eu
node scripts/embed.mjs
mkdir -p dist/server dist/.openai
if [ -f .openai/hosting.json ]; then
  cp .openai/hosting.json dist/.openai/
fi
cp -R drizzle dist/
node_modules/.bin/esbuild worker/index.js --bundle --format=esm --platform=browser --target=es2022 --loader:.html=text --loader:.css=text --outfile=dist/server/index.js