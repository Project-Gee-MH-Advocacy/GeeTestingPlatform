#!/usr/bin/env bash
# Run only against a reviewed private checkout, never a live Mac workspace.
set -euo pipefail
umask 077
suite=$(cd "$(dirname "$0")/.." && pwd)
: "${GEE_SOURCE_ROOT:?Set GEE_SOURCE_ROOT to a private checkout containing outputs/}"
cd "$GEE_SOURCE_ROOT"
export GEE_SOURCE_ROOT="$PWD"
export NODE_PATH="$suite/node_modules${NODE_PATH:+:$NODE_PATH}"

if [[ ! -f outputs/AWS/gee-com/ai/TestAi.java || ! -f outputs/tests/services.sh ||
      ! -f outputs/AWS/dev/templates.sh || ! -f outputs/AWS/dev/bundle.sh ||
      ! -f outputs/tests/gee_contract/contract.sh || ! -f outputs/tests/source_checks.cjs ||
      ! -f outputs/AWS/gee-com/build.sh || ! -f outputs/AWS/gee-com/fact-checker-test.cjs ]]; then
  echo "Missing private release inputs. Use a complete current checkout containing outputs/." >&2
  exit 1
fi
if [[ -e outputs/private || -e outputs/AWS/dev/receipts.json ]]; then
  echo "Local records found. Use a clean private release checkout." >&2
  exit 1
fi

# The tests supply in-process doubles. Never inherit a live profile.
for name in ${!AWS_@} ${!CODEBUILD_@}; do unset "$name"; done
unset GH_TOKEN GITHUB_TOKEN SNAPS
export AWS_CONFIG_FILE=/dev/null AWS_SHARED_CREDENTIALS_FILE=/dev/null
export AWS_EC2_METADATA_DISABLED=true
javac -version 2>&1 | grep -Eq '^javac 21([.]|$)' || { echo 'Use JDK 21' >&2; exit 1; }
node -e "require('node:assert/strict').equal(process.versions.node.split('.')[0], '24', 'Use Node 24')"
node -e "require('node:assert/strict').equal(require('playwright/package.json').version, '1.62.1')"
if [[ "$OSTYPE" == darwin* && -z "${CI:-}" ]]; then
  # The existing suites use installed Chrome on a Mac and Playwright Chromium in CI.
  mkdir -p work
else
  export CI=true
fi

tmp=$(mktemp -d "${TMPDIR:-/tmp}/gee-stage.XXXXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
out="$tmp/artifacts"
mkdir "$out"
if [[ $# -gt 1 ]]; then echo 'Usage: bash release/verify.sh [new-output-directory]' >&2; exit 2; fi
if [[ $# -eq 1 && ( -e "$1" || -L "$1" ) ]]; then echo 'Output directory must be new.' >&2; exit 2; fi

# Keep the candidate's own checks paired with its implementation, templates and assets.
# Run the independent public contracts against that same implementation as well.
java "$suite/services/Run.java"
javac --release 21 -proc:none -encoding UTF-8 -Xlint:all -Werror -d "$tmp" "$suite/tests/Json.java" "$suite/release/Templates.java"
templates() { java -cp "$tmp" Templates "$@"; }
check_candidate() { bash outputs/tests/services.sh "$@"; }

echo 'Checking the 132 chat cases and 420 guided conversations'
GEE_REPORT="$out/gee-contract-results.json" node outputs/tests/gee_contract/run.cjs --shared-dev
bash outputs/tests/gee_contract/contract.sh unit
GUIDE_REPORT="$out/gee-guidance-results.json" bash outputs/tests/gee_contract/contract.sh gateway

echo 'Building and testing the patient site and simulated answers'
node --check outputs/app.js
node --check outputs/AWS/gee-com/site.js
templates outputs/AWS/gee-com/Site.yml
bash outputs/AWS/gee-com/build.sh answer "$tmp/answers"
(cd "$tmp/answers" && if command -v sha256sum >/dev/null; then sha256sum -c SHA256SUMS; else shasum -a 256 -c SHA256SUMS; fi)
cp "$tmp/answers/gee-answer.json" "$out/"
templates "$out/gee-answer.json"
check_candidate site
bash outputs/AWS/gee-com/build.sh patient "$out/gee-com.html"
node outputs/AWS/gee-com/check.cjs "$out/gee-com.html"
node outputs/AWS/gee-com/fact-checker-test.cjs "$out/gee-com.html"
node outputs/AWS/gee-com/ai/browser.cjs "$out/gee-com.html"

echo 'Checking routes, anonymous counters, authentication and templates'
node --check outputs/server.mjs
templates outputs/AWS/dev/Delivery.json outputs/AWS/dev/FictionalDev.json \
  outputs/AWS/prod/Public.yml outputs/AWS/prod/Regional.yml outputs/AWS/prod/Identity.yml
check_candidate public_routes
check_candidate public_telemetry
check_candidate advocacy_web
check_candidate advocacy_guests
check_candidate advocacy_traffic
check_candidate advocacy_trends
check_candidate build_identity "$out/identity-ready.yml"
templates "$out/identity-ready.yml"
check_candidate identity "$out/identity-dev.yml"
templates "$out/identity-dev.yml"

echo 'Checking synthetic model policy, advocacy, mail, processing and browser flows'
check_candidate chat_dev --policy-ci
node --check outputs/AWS/dev/chat/features.js
node --check outputs/AWS/dev/chat/advocacy.js
node outputs/tests/advocacy.cjs
node --check outputs/AWS/dev/chat/capture.js
bash outputs/AWS/dev/templates.sh operations project-g-synthetic-dev-Records-Test "$tmp/operations.json"
templates "$tmp/operations.json"
node outputs/tests/flows.cjs
node outputs/tests/browser.cjs
node outputs/tests/private_form.cjs
node outputs/tests/login_integration.cjs

echo 'Packaging both previews and checking their sources and synthetic monitor'
check_candidate package "$out/runtime.jar"
jar --list --file "$out/runtime.jar" > "$tmp/runtime-classes"
grep -Fq '.class' "$tmp/runtime-classes"
bash outputs/AWS/gee-com/build.sh founder "$out/public.zip"
unzip -q "$out/public.zip" -d "$tmp/public-preview"
node outputs/AWS/prod/test-public.cjs "$tmp/public-preview"
node outputs/tests/source_checks.cjs "$tmp/public-preview" "$out/gee-com.html"
check_candidate public_resources "$tmp/public-preview" "$out/gee-com.html"
bash outputs/AWS/prod/gateway/monitor.sh "$tmp/public-preview"
bash outputs/AWS/prod/gateway/monitor.sh --stack > "$out/public-monitor.json"
templates "$out/public-monitor.json"
bash outputs/AWS/dev/bundle.sh "$out/workers.zip"
test -s "$out/workers.zip"

# Copy only the ten expected files after all checks succeed. No screenshots, logs or workspace.
if [[ $# -eq 1 ]]; then
  destination="$1"
  mkdir -- "$destination"
else
  destination=$(mktemp -d "${TMPDIR:-/tmp}/gee-verified.XXXXXXXX")
fi
for file in gee-contract-results.json gee-guidance-results.json identity-ready.yml identity-dev.yml \
            runtime.jar workers.zip public.zip gee-com.html gee-answer.json public-monitor.json; do
  [[ -f "$out/$file" && -s "$out/$file" && ! -L "$out/$file" ]] || exit 1
  cp "$out/$file" "$destination/"
done
echo "All private checks passed. Outputs saved in $destination"
