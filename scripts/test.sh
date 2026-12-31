#!/bin/sh
# Every check, in containers. Needs only Docker.
set -eu
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*"@playwright\/test": "\(.*\)".*/\1/p' package.json)

docker build --quiet --target dev --tag nuruiq-web-test . >/dev/null
docker run --rm nuruiq-web-test sh -c "npm run -s lint && npm run -s types && npm run -s test"
# The image with the browsers has another system library, so it installs its own packages.
docker build --quiet --tag nuruiq-web-browser --build-arg "VERSION=$version" --file tests/e2e/Dockerfile . >/dev/null
docker run --rm --ipc=host --memory 2g nuruiq-web-browser npx playwright test "$@"
