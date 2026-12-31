"""Run the portable reporting regressions. No credentials or network permissions required."""
import os
from pathlib import Path
import sys
import unittest


def run():
    # Never inherit workstation preferences that change the fixture schema.
    for flag in ("GEE_LIVE_CHECKS", "GEE_LIVE_CLAIMS"):
        os.environ.pop(flag, None)
    suite = unittest.defaultTestLoader.discover(str(Path(__file__).resolve().parent))
    if not suite.countTestCases():
        raise RuntimeError("No telemetry checks found")
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    return int(not result.wasSuccessful())


def offline_only(event, _args):
    if event in {"socket.connect", "socket.getaddrinfo", "socket.bind", "socket.sendto"}:
        raise RuntimeError("Telemetry tests must stay offline")


if __name__ == "__main__":
    sys.addaudithook(offline_only)
    sys.dont_write_bytecode = True
    sys.exit(run())
