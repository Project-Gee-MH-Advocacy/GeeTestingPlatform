#!/usr/bin/env bash
# Synthetic reports only. Limit the JVM to java.base and leave cloud profiles out of the test process.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
[[ $# == 0 || ( $# == 1 && $1 == dashboard ) ]] || exit 2
unset GEE_LIVE_CHECKS GEE_LIVE_CLAIMS
for key in ${!AWS_@}; do unset "$key"; done
classes=$(mktemp -d "${TMPDIR:-/tmp}/gee-reports.XXXXXXXX")
trap 'rm -rf -- "$classes"' EXIT
java -m jdk.compiler/com.sun.tools.javac.Main -Xlint:all -Werror -proc:none -encoding UTF-8 \
  -d "$classes" tests/{Json,Gateway}.java telemetry/*.java
run=(java -ea --limit-modules java.base -cp "$classes")
"${run[@]}" TestReports "$@"
if [[ $# == 0 ]]; then
  "${run[@]}" TestActivity
  "${run[@]}" TestMetrics
fi
