"""Synthetic contracts for guest correlation, traffic categories, trends and web reports."""
import json
import unittest
from unittest.mock import Mock

from activity_fixture import SITES, source, traffic, split_hints, health, guest_rows, history, pages


def example(site):
    return {"origin": "https://" + site, "content-type": "text/plain", "x-gee-health": "1",
            "sec-fetch-site": "same-origin", "sec-fetch-mode": "navigate", "sec-fetch-dest": "document",
            "sec-fetch-user": "?1", "user-agent": "private HeadlessChrome/999", "protocol": "HTTP/2",
            "method": "GET", "referer": "https://other.invalid/private"}


class AdvocacyGuests(unittest.TestCase):
    def test_guest_detail_is_numeric_and_requires_exact_correlation(self):
        stamp = 1_800_000_000_000
        event = dict(request="private", site=2, page=1, timestamp=stamp, nickname="private")
        request = dict(id="private", status=303, latency=33, bytes=0, backendMs=25, backendStatus=200)
        result = guest_rows([event, dict(event, site=0, page=0, request="unmatched"), dict(event, page="private")],
                            [request, dict(request, id="private-2", latency=100)])
        self.assertTrue(result["incomplete"])
        self.assertNotIn("private", json.dumps(result))
        self.assertEqual(result["rows"], [
            [stamp, 2, 1, 1, 303, 33, 0, 25, 200], [stamp, 0, 0, 1, None, None, None, None, None]
        ])
        malformed = guest_rows([event], [dict(request, latency="private")])
        self.assertTrue(malformed["incomplete"])
        self.assertNotIn("private", json.dumps(malformed))

    def test_entry_site_is_exact(self):
        for site in SITES:
            for suffix, expected in (("/landing?private", 1), ("/get-help/#private", 2),
                                     (".other.invalid/landing", 0), ("@other.invalid/landing", 0)):
                self.assertEqual(source("https://" + site + suffix, site), expected)
            self.assertEqual(source("", site), 0)


class AdvocacyTraffic(unittest.TestCase):
    def test_categories_and_opt_out(self):
        for site in SITES:
            h = example(site)
            self.assertEqual(traffic(h, site), [2, 1, 1, 3, 1, 1, 1])
            for key in ("dnt", "sec-gpc"):
                self.assertIsNone(traffic({**h, key: "1"}, site))
            self.assertIsNone(traffic({**h, "user-agent": None}, site))
            for agent, code in (("Googlebot/1", 2), ("Discordbot", 3), ("UptimeRobot", 4),
                                ("curl/8", 5), ("Browser/1", 0)):
                self.assertEqual(traffic({**h, "user-agent": agent}, site)[1], code)
            for name, code in (("same-origin", 2), ("same-site", 3), ("none", 1), ("cross-site", 4), ("other", 0)):
                self.assertEqual(traffic({**h, "sec-fetch-site": name}, site)[0], code)

    def test_related_sites_and_lookalikes(self):
        for site, other in zip(SITES, reversed(SITES)):
            h = {**example(site), "sec-fetch-site": "cross-site"}
            for host, expected in (("www." + other, 5), (other + ".invalid", 4), (other + "@other.invalid", 4)):
                h["referer"] = "https://" + host + "/private"
                self.assertEqual(traffic(h, site)[0], expected)
                self.assertNotIn("private", str(traffic(h, site)))

    def test_optional_fields_do_not_change_row_positions(self):
        hints = [2, 1, 1, 3, 1, 1, 1]
        rows = [[0] * 9 + [hints], [1] * 9]
        self.assertEqual(split_hints(rows), ([[0] * 9, [1] * 9], [hints, None]))
        for bad in (["private"] + [1] * 6, [1] * 6, [1] * 8, [0] * 7, [7] * 7, "private", [True] * 7):
            with self.assertRaises(ValueError):
                split_hints([[0] * 9 + [bad]])


class AdvocacyTrends(unittest.TestCase):
    def test_rolling_windows_exclude_expired_and_future_rows(self):
        day = 20000
        rows = [dict(day=day-age, visits=n) for age, n in ((0, 7), (2, 12), (16, 2), (31, 99), (-1, 99))]
        self.assertEqual(history(rows, day, "visits"), [7, 19, 21])
        self.assertEqual(history(rows, day, "missing"), [None] * 3)
        self.assertEqual(history(rows, day, "visits", 20), [None, None, 21])

    def test_width_buckets_and_missing_observations(self):
        for site in SITES:
            status, metrics = health(site, example(site), "vr101xc")
            self.assertEqual(status, 204)
            self.assertEqual(metrics, dict(BrowserLoads=1, Reloads=1, Compact=1, SlowFirst=100, SlowDOM=0, SlowLoad=100))
            self.assertEqual(health(site, example(site), "vb0xx1w"),
                             (204, dict(BrowserLoads=1, HistoryNavigations=1, Wide=1, SlowFirst=0, SlowPaint=100)))


class AdvocacyWeb(unittest.TestCase):
    def test_page_and_redact(self):
        now = 1_800_000_000_000
        event = dict(timestamp=now-22, id="private", route="/private", status=200, latency=34,
                     bytes=145, backendMs=28, backendStatus=200)
        read = Mock(side_effect=[{"events": [], "next": "second"}, {"events": [event, dict(event, status=700)]}])
        report = pages(read, now)
        self.assertEqual(report, [1, [[now-22, 200, 34, 145, 28, 200]]])
        self.assertNotIn("private", json.dumps(report))
        self.assertEqual(read.call_count, 2)
        self.assertEqual(pages(lambda _: {"events": [event]}, now), [0, report[1]])

    def test_missing_pagination_and_incomplete_data(self):
        self.assertEqual(pages(Mock(side_effect=RuntimeError("private")), 0), [2, []])
        self.assertEqual(pages(lambda _: {"events": [], "next": "loop"}, 0), [1, []])
        self.assertEqual(pages(lambda _: {"events": []}, 0), [0, []])


class PublicTelemetry(unittest.TestCase):
    def test_navigation_and_error_codes(self):
        for site in SITES:
            h = example(site)
            self.assertEqual(health(site, h, "vr001x"), (204, dict(
                Reloads=1, BrowserLoads=1, SlowFirst=0, SlowLoad=100, SlowDOM=0)))
            self.assertEqual(health(site, h, "vb1111")[1]["HistoryNavigations"], 1)
            for code, key in (("script", "ScriptErrors"), ("resource", "AssetErrors"), ("promise", "PromiseErrors")):
                self.assertEqual(health(site, h, code), (204, {key: 1}))

    def test_malformed_reports_do_not_emit_metrics(self):
        for site in SITES:
            for raw in ("", "private-text", "email@", "vn0000\n", "vaxx10", "vn0000a", "script ", "🔥",
                        None, "vr1111d", "vn1111cc", "x", "vn10x1/", "script\n"):
                self.assertEqual(health(site, example(site), raw), (400, {}))

    def test_same_origin_only_respects_privacy_headers(self):
        for site in SITES:
            h = example(site)
            for extra in ({"origin": "https://other.invalid"}, {"dnt": "1"}, {"sec-gpc": "1"},
                          {"cookie": "private"}, {"x-gee-health": "0"}, {"content-type": "text/html"},
                          {"sec-fetch-site": "cross-site"}):
                self.assertEqual(health(site, {**h, **extra}, "vn1111"), (403, {}))
            for flag in ("cookies", "query", "encoded"):
                self.assertEqual(health(site, h, "vn1111", **{flag: True}), (403, {}))

    def test_restore_is_a_fixed_category(self):
        for site in SITES:
            for kind in ("guide", "story", "sources", "about", "privacy"):
                self.assertEqual(health(site, example(site), kind, restore=True), (200, {kind: 1, "restores": 1}))
            self.assertEqual(health(site, example(site), "entry", restore=True), (400, {}))
            self.assertEqual(health(site, example(site), None, restore=True), (200, {"restores": 1}))
