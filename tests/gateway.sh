#!/usr/bin/env bash
# Build in a private temporary directory. No package downloads or tracked outputs.
set -euo pipefail
umask 077
tests=$(cd "$(dirname "$0")" && pwd)
classes=$(mktemp -d "${TMPDIR:-/tmp}/gee-gateway.XXXXXXXX")
trap 'rm -rf -- "$classes"' EXIT
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -Xlint:all -Werror -d "$classes" "$tests"/{Json,Gateway,TestGateway,Guards}.java
case "${1:-guidance}" in
  unit) [[ $# == 1 ]] || exit 2; java -ea -Dgee.tests="$tests" -cp "$classes" TestGateway ;;
  guidance|manifest|validate) java -Dgee.tests="$tests" -cp "$classes" Gateway "$@" ;;
  *) exit 2 ;;
esac
