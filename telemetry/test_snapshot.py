"""Check the same public client fixtures that Chromium executes, including negative controls."""
from pathlib import Path
import re
import unittest

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
CONTACTS = re.compile(
    r"@(?!:|example\.invalid\b(?!\.))|/Users/|[A-F0-9]{8} · SEQ|<template|data:image|"
    r"https?://(?!example\.invalid/)|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b|\d{10,}|__GEE_INFO__|BEGIN .* KEY"
)


def validate(source):
    if CONTACTS.search(source):
        raise ValueError("Potential non-fictional data in browser fixture")


class Isolation(unittest.TestCase):
    def test_directory_is_synthetic(self):
        source = (FIXTURES / "mac.js").read_text(encoding="utf-8")
        start = source.index(" const colleges=")
        directory = source[start:source.index(" function collegeSections(", start)]
        self.assertIn("Synthetic directory", directory)
        self.assertIn("physicianComplaint", directory)
        self.assertIn("nurseComplaint", directory)
        self.assertIn("example.invalid/", directory)
        self.assertNotIn("example.test", directory)
        self.assertNotIn("555-0118", directory)

    def test_unknown_contact_locations_fail_closed(self):
        for filename in ("mac.js", "preset.js", "guided.js"):
            source = (FIXTURES / filename).read_text(encoding="utf-8")
            validate(source)
            for marker in ("user@example.test", "https://example.invalid.example.test/",
                           "http://example.test/", "202-555-0118", "2025550118",
                           "<template>", "data:image", "/Users/fictional/", "00000000 · SEQ"):
                with self.subTest(filename=filename, marker=marker), self.assertRaises(ValueError):
                    validate(source + "/*" + marker + "*/")
