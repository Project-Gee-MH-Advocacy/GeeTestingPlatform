#!/usr/bin/env bash
# Run only against a reviewed private checkout, never a live Mac workspace.
set -euo pipefail
umask 077
suite=$(cd "$(dirname "$0")/.." && pwd)
: "${GEE_SOURCE_ROOT:?Set GEE_SOURCE_ROOT to a private checkout containing outputs/}"
cd "$GEE_SOURCE_ROOT"
export GEE_SOURCE_ROOT="$PWD"
export NODE_PATH="$suite/node_modules${NODE_PATH:+:$NODE_PATH}"

if [[ ! -f outputs/AWS/gee-com/ai/TestAi.java || ! -f outputs/tests/public_resources.py ||
      ! -f outputs/AWS/dev/templates.sh || ! -f outputs/AWS/dev/bundle.sh ||
      ! -f outputs/tests/gee_contract/contract.sh || ! -f outputs/tests/source_checks.cjs || ! -f outputs/tests/advocacy_trends.py ||
      ! -f outputs/AWS/gee-com/build.sh || ! -f outputs/AWS/gee-com/oracle-test.cjs || ! -f outputs/AWS/dev/requirements.txt ]]; then
  echo "Missing private release inputs. Use a complete current checkout containing outputs/." >&2
  exit 1
fi
if [[ -e outputs/private || -e outputs/AWS/dev/receipts.json ]]; then
  echo "Local records found. Use a clean private release checkout." >&2
  exit 1
fi

# The tests supply their own Moto and in-process doubles. Never inherit a live profile.
for name in ${!AWS_@} ${!CODEBUILD_@}; do unset "$name"; done
unset GH_TOKEN GITHUB_TOKEN PYTHONOPTIMIZE SNAPS
export AWS_CONFIG_FILE=/dev/null AWS_SHARED_CREDENTIALS_FILE=/dev/null BOTO_CONFIG=/dev/null
export AWS_EC2_METADATA_DISABLED=true PYTHONDONTWRITEBYTECODE=1
export TEST_PYTHON="$(command -v python)" DEV_PYTHON="$(command -v python)"
python -c 'import sys; assert sys.version_info[:2] == (3, 12), "Use Python 3.12"'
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
python "$suite/services/run.py"

echo 'Checking the 132 chat cases and 420 guided conversations'
GEE_REPORT="$out/gee-contract-results.json" node outputs/tests/gee_contract/run.cjs --shared-dev
bash outputs/tests/gee_contract/contract.sh unit
GUIDE_REPORT="$out/gee-guidance-results.json" bash outputs/tests/gee_contract/contract.sh gateway

echo 'Building and testing the patient site and simulated answers'
node --check outputs/app.js
node --check outputs/AWS/gee-com/site.js
cfn-lint -r ca-central-1 -t outputs/AWS/gee-com/Site.yml
bash outputs/AWS/gee-com/build.sh answer "$tmp/answers"
(cd "$tmp/answers" && if command -v sha256sum >/dev/null; then sha256sum -c SHA256SUMS; else shasum -a 256 -c SHA256SUMS; fi)
cp "$tmp/answers/gee-answer.json" "$out/"
cfn-lint -r ca-central-1 -t "$out/gee-answer.json"
python outputs/AWS/gee-com/test.py
bash outputs/AWS/gee-com/build.sh patient "$out/gee-com.html"
node outputs/AWS/gee-com/check.cjs "$out/gee-com.html"
node outputs/AWS/gee-com/oracle-test.cjs "$out/gee-com.html"
node outputs/AWS/gee-com/ai/browser.cjs "$out/gee-com.html"

echo 'Checking routes, anonymous counters, authentication and templates'
node --check outputs/server.mjs
cfn-lint -r ca-central-1 -t outputs/AWS/dev/Delivery.json outputs/AWS/dev/FictionalDev.json \
  outputs/AWS/prod/Public.yml outputs/AWS/prod/Regional.yml outputs/AWS/prod/Identity.yml
python outputs/tests/public_routes.py
python outputs/tests/public_telemetry.py
python outputs/tests/advocacy_web.py
python outputs/tests/advocacy_guests.py
python outputs/tests/advocacy_traffic.py
python outputs/tests/advocacy_trends.py
python outputs/tests/test_member_auth.py
python outputs/AWS/prod/build_identity.py "$out/identity-ready.yml"
cfn-lint -r ca-central-1 -t "$out/identity-ready.yml"
python outputs/AWS/dev/identity.py "$out/identity-dev.yml"
cfn-lint -r ca-central-1 -t "$out/identity-dev.yml"

echo 'Checking synthetic model policy, advocacy, mail, processing and browser flows'
python outputs/tests/dev_sonnet.py
python outputs/tests/test_sonnet_watch.py
python outputs/tests/chat_dev.py --policy-ci
node --check outputs/AWS/dev/chat/features.js
node --check outputs/AWS/dev/chat/advocacy.js
python outputs/tests/test_advocacy.py
node outputs/tests/advocacy.cjs
node --check outputs/AWS/dev/chat/capture.js
python outputs/tests/dev_mail.py
bash outputs/AWS/dev/templates.sh operations project-g-synthetic-dev-Records-Test "$tmp/operations.json"
cfn-lint -r ca-central-1 -t "$tmp/operations.json"
python outputs/tests/processing.py
node outputs/tests/flows.cjs
node outputs/tests/browser.cjs
node outputs/tests/private_form.cjs
node outputs/tests/login_integration.cjs

echo 'Packaging both previews and checking their sources and synthetic monitor'
python -m pip install -r outputs/AWS/dev/requirements.txt --target "$tmp/bundle" --only-binary=:all:
bash outputs/AWS/gee-com/build.sh founder "$out/public.zip"
unzip -q "$out/public.zip" -d "$tmp/public-preview"
node outputs/AWS/prod/test-public.cjs "$tmp/public-preview"
node outputs/tests/source_checks.cjs "$tmp/public-preview" "$out/gee-com.html"
python outputs/tests/public_resources.py "$tmp/public-preview" "$out/gee-com.html"
bash outputs/AWS/prod/gateway/monitor.sh "$tmp/public-preview"
bash outputs/AWS/prod/gateway/monitor.sh --stack > "$out/public-monitor.json"
cfn-lint -r ca-central-1 -t "$out/public-monitor.json"
bash outputs/AWS/dev/bundle.sh "$tmp/bundle" "$out/workers.zip"
test -s "$out/workers.zip"

# Copy only the nine expected files after all checks succeed. No screenshots, logs or workspace.
if [[ $# -eq 1 ]]; then
  destination="$1"
  mkdir -- "$destination"
else
  destination=$(mktemp -d "${TMPDIR:-/tmp}/gee-verified.XXXXXXXX")
fi
for file in gee-contract-results.json gee-guidance-results.json identity-ready.yml identity-dev.yml \
            workers.zip public.zip gee-com.html gee-answer.json public-monitor.json; do
  [[ -f "$out/$file" && -s "$out/$file" && ! -L "$out/$file" ]] || exit 1
  cp "$out/$file" "$destination/"
done
echo "All private checks passed. Outputs saved in $destination"
