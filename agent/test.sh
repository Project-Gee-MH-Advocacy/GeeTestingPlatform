#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 0 ]]; then
  printf 'Usage: bash agent/test.sh\n' >&2
  exit 2
fi
for tool in javac java mktemp; do
  command -v "$tool" >/dev/null || { printf 'Missing %s\n' "$tool" >&2; exit 1; }
done

cd "$(dirname "$0")"
javac -version
classes=$(mktemp -d "${TMPDIR:-/tmp}/GeeAgentContract.XXXXXXXX")
trap 'rm -rf -- "$classes"' EXIT
javac --release 17 -encoding UTF-8 -Xlint:all -Werror -d "$classes" \
  src/com/projectgee/testing/AgentContract.java \
  test/com/projectgee/testing/AgentContractTest.java
java -ea -cp "$classes" com.projectgee.testing.AgentContractTest
