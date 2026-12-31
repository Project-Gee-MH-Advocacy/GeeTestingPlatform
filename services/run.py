"""Run the shared service contracts, always with network access blocked."""
import importlib
import os
from pathlib import Path
import sys
import unittest

HERE = Path(__file__).resolve().parent
SUITES = ("test_member_auth", "dev_mail", "dev_sonnet", "test_sonnet_watch",
          "test_advocacy", "processing")


def offline(event, args):
    if event in {"socket.connect", "socket.sendto", "socket.getaddrinfo"}:
        raise RuntimeError("Service tests require isolated fixtures")


def main():
    if not __debug__:
        raise SystemExit("Run without Python optimizations")
    for key in list(os.environ):
        if key.startswith("AWS_"):
            del os.environ[key]
    os.environ.update(AWS_CONFIG_FILE=os.devnull, AWS_SHARED_CREDENTIALS_FILE=os.devnull,
                      AWS_EC2_METADATA_DISABLED="true", BOTO_CONFIG=os.devnull,
                      AWS_DEFAULT_REGION="ca-central-1")
    sys.addaudithook(offline)
    root = os.environ.get("GEE_SOURCE_ROOT")
    if root:
        sources = Path(root).resolve() / "outputs"
        directories = [sources / "AWS/dev", sources / "AWS/dev/chat", sources / "AWS/prod"]
        for directory in directories:
            if not directory.is_dir():
                raise SystemExit("GEE_SOURCE_ROOT needs a complete release checkout with outputs/")
        print("Testing checkout code against simulated AWS services.", flush=True)
    else:
        directories = [HERE / "doubles"]
        print("Testing service contracts against synthetic implementations.", flush=True)
    sys.path[:0] = [str(HERE / "cases"), *(str(directory) for directory in directories)]
    suite = unittest.TestSuite()
    for name in SUITES:
        suite.addTests(unittest.defaultTestLoader.loadTestsFromModule(importlib.import_module(name)))
    if suite.countTestCases() < 36:
        raise SystemExit("Missing service tests")
    if not root:
        suite.addTests(unittest.defaultTestLoader.loadTestsFromModule(importlib.import_module("test_exercises")))
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    return 0 if result.wasSuccessful() and not result.skipped else 1


if __name__ == "__main__":
    sys.exit(main())
