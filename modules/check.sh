#!/usr/bin/env bash
# Offline integration check for adjacent checkouts, including the private routing module.
set -euo pipefail
[[ $# == 0 ]] || exit 2
cd "$(dirname "$0")"
export GEE_SOURCES
GEE_SOURCES=$(cd ../.. && pwd)
for project in GeeLargeLanguageModelPrompts GeePrivacySafeguards; do
  if [[ ! -r "$GEE_SOURCES/$project/scripts/test.sh" ]]; then
    echo "Missing $project. See modules/README.md for the required checkouts." >&2
    exit 1
  fi
  bash "$GEE_SOURCES/$project/scripts/test.sh"
done
bash "$GEE_SOURCES/GeeAgentTelemetry/scripts/check-contract.sh"
bash "$GEE_SOURCES/GeeFrontendWebApplication/scripts/build.sh"
node --test source-finder.test.mjs
