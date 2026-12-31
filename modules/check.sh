#!/usr/bin/env bash
# Offline integration check for adjacent public checkouts. Requires no AWS access.
set -euo pipefail
[[ $# == 0 ]] || exit 2
cd "$(dirname "$0")"
export GEE_SOURCES
GEE_SOURCES=$(cd ../.. && pwd)
for project in GeeHorizontalPromptAndRouting GeePrivacySafeguards; do
  bash "$GEE_SOURCES/$project/scripts/test.sh"
done
bash "$GEE_SOURCES/GeeAgentTelemetry/scripts/check-contract.sh"
bash "$GEE_SOURCES/GeeFrontendWebApplication/scripts/build.sh"
node --test source-finder.test.mjs
