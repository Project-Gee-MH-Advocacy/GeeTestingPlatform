#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
classes=$(mktemp -d "${TMPDIR:-/tmp}/gee-monitoring.XXXXXXXX")
trap 'rm -rf -- "$classes"' EXIT
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -Xlint:all -Werror -d "$classes" ../tests/Json.java Monitoring.java
java -Dgee.beta=. -cp "$classes" Monitoring
