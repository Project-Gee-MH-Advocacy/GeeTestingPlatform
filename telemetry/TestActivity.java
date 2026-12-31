import java.util.*;

/** Thirteen offline contracts for activity, redaction and opt-out behavior. */
final class TestActivity {
    private static Map<String,Object> example(String site) {
        return Map.of("origin", "https://" + site, "content-type", "text/plain", "x-gee-health", "1",
            "sec-fetch-site", "same-origin", "sec-fetch-mode", "navigate", "sec-fetch-dest", "document",
            "sec-fetch-user", "?1", "user-agent", "private HeadlessChrome/999", "protocol", "HTTP/2", "method", "GET");
    }

    private static Map<String,Object> with(Map<String,?> source, String key, Object value) {
        var copy = new HashMap<String,Object>(source);
        copy.put(key, value);
        return copy;
    }

    private static void eq(Object actual, Object expected) {
        if (!Objects.equals(actual, expected)) throw new AssertionError("Unexpected activity result");
    }

    private static void redacted(Object value) {
        String json = Json.stringify(value);
        if (json.contains("private") || json.contains("fictional-marker")) throw new AssertionError("Text reached the dashboard");
    }

    private static void guestCorrelation() {
        long stamp = 1_800_000_000_000L;
        var event = Map.of("request", "private", "site", 2, "page", 1, "timestamp", stamp, "nickname", "private");
        var request = Map.of("id", "private", "status", 303, "latency", 33, "bytes", 0, "backendMs", 25, "backendStatus", 200);
        var unmatched = Map.of("request", "unmatched", "site", 0, "page", 0, "timestamp", stamp);
        var result = Activity.guestRows(List.of(event, unmatched, with(event, "page", "private")),
            List.of(request, with(with(request, "id", "private-2"), "latency", 100)));
        eq(result.get("incomplete"), true);
        redacted(result);
        eq(result.get("rows"), List.of(List.of(stamp, 2, 1, 1, 303, 33, 0, 25, 200),
            Arrays.asList(stamp, 0, 0, 1, null, null, null, null, null)));
        var malformed = Activity.guestRows(List.of(event), List.of(with(request, "latency", "private")));
        eq(malformed.get("incomplete"), true);
        redacted(malformed);
        redacted(Activity.guestRows(List.of(with(event, "timestamp", "private")), List.of(request)));
        var report = Activity.exampleReport();
        redacted(report);
        eq(report, Json.parse("""
            {"loads":[4,12,48],"paint":[null,null,null],"hints":[[2,1,0,0,0,0,0],[4,0,0,0,0,0,0]],
             "incomplete":true,"rows":[[10,1,1,1,303,17,0,10,200],[12,2,0,1,null,null,null,null,null]]}
            """));
    }

    private static void entrySite(String site) {
        Map.of("/landing?private", 1, "/get-help/#private", 2, ".other.invalid/landing", 0, "@other.invalid/landing", 0)
            .forEach((suffix, expected) -> eq(Activity.source("https://" + site + suffix, site), expected));
        eq(Activity.source("", site), 0);
        eq(Activity.source("http://" + site + "/landing", site), 0);
    }

    private static void categories(String site) {
        var headers = with(example(site), "referer", "https://other.invalid/private");
        eq(Activity.traffic(headers, site), List.of(2, 1, 1, 3, 1, 1, 1));
        for (String key : List.of("dnt", "sec-gpc")) eq(Activity.traffic(with(headers, key, "1"), site), null);
        eq(Activity.traffic(with(headers, "user-agent", null), site), null);
        Map.of("Googlebot/1", 2, "Discordbot", 3, "UptimeRobot", 4, "curl/8", 5, "Browser/1", 0)
            .forEach((agent, code) -> eq(Activity.traffic(with(headers, "user-agent", agent), site).get(1), code));
        Map.of("same-origin", 2, "same-site", 3, "none", 1, "cross-site", 4, "other", 0)
            .forEach((origin, code) -> eq(Activity.traffic(with(headers, "sec-fetch-site", origin), site).get(0), code));
    }

    private static void relatedSites(String site) {
        String other = Activity.SITES.get(1 - Activity.SITES.indexOf(site));
        var headers = with(example(site), "sec-fetch-site", "cross-site");
        Map.of("www." + other, 5, other + ".invalid", 4, other + "@other.invalid", 4).forEach((host, expected) -> {
            var values = Activity.traffic(with(headers, "referer", "https://" + host + "/private"), site);
            eq(values.get(0), expected);
            redacted(values);
        });
    }

    private static List<?> row(Object hints) {
        var row = new ArrayList<Object>(Collections.nCopies(9, 0));
        row.add(hints);
        return row;
    }

    private static void optionalFields() {
        var hints = List.of(2, 1, 1, 3, 1, 1, 1);
        var plain = Collections.nCopies(9, 1);
        var result = Activity.splitHints(List.of(row(hints), plain));
        eq(result.rows(), List.of(Collections.nCopies(9, 0), plain));
        eq(result.hints(), Arrays.asList(hints, null));
        for (Object bad : List.of(List.of("private", 1, 1, 1, 1, 1, 1), Collections.nCopies(6, 1),
                Collections.nCopies(8, 1), Collections.nCopies(7, 0), Collections.nCopies(7, 7),
                "private", Collections.nCopies(7, true))) {
            try { Activity.splitHints(List.of(row(bad))); }
            catch (IllegalArgumentException expected) { continue; }
            throw new AssertionError("Malformed traffic category accepted");
        }
    }

    private static void rollingWindows() {
        int day = 20000;
        var rows = List.of(Map.of("day", day, "visits", 7), Map.of("day", day-2, "visits", 12),
            Map.of("day", day-16, "visits", 2), Map.of("day", day-31, "visits", 99), Map.of("day", day+1, "visits", 99));
        eq(Activity.history(rows, day, "visits", 1), List.of(7, 19, 21));
        eq(Activity.history(rows, day, "missing", 1), Collections.nCopies(3, null));
        eq(Activity.history(rows, day, "visits", 20), Arrays.asList(null, null, 21));
    }

    private static void widthBuckets(String site) {
        eq(Activity.health(site, example(site), "vr101xc"), new Activity.Response(204,
            Map.of("BrowserLoads", 1, "Reloads", 1, "Compact", 1, "SlowFirst", 100, "SlowDOM", 0, "SlowLoad", 100)));
        eq(Activity.health(site, example(site), "vb0xx1w"), new Activity.Response(204,
            Map.of("BrowserLoads", 1, "HistoryNavigations", 1, "Wide", 1, "SlowFirst", 0, "SlowPaint", 100)));
    }

    private static void pageAndRedact() {
        long now = 1_800_000_000_000L;
        var event = Map.of("timestamp", now-22, "id", "private", "route", "/private", "status", 200, "latency", 34,
            "bytes", 145, "backendMs", 28, "backendStatus", 200);
        var tokens = new ArrayList<String>();
        var report = Activity.pages(token -> {
            tokens.add(token);
            return token == null ? new Activity.Page(List.of(), "second")
                : new Activity.Page(List.of(event, with(event, "status", 700)), null);
        }, now);
        eq(report, List.of(1, List.of(List.of(now-22, 200, 34, 145, 28, 200))));
        redacted(report);
        eq(tokens, Arrays.asList(null, "second"));
        eq(Activity.pages(token -> new Activity.Page(List.of(event), null), now), List.of(0, report.get(1)));
        eq(Activity.pages(token -> new Activity.Page(List.of(with(event, "timestamp", now),
            with(event, "latency", Double.NaN), with(event, "bytes", true)), null), now), List.of(1, List.of()));
    }

    private static void pagination() {
        eq(Activity.pages(token -> { throw new IllegalStateException("private"); }, 0), List.of(2, List.of()));
        eq(Activity.pages(token -> new Activity.Page(List.of(), "loop"), 0), List.of(1, List.of()));
        eq(Activity.pages(token -> new Activity.Page(List.of(), null), 0), List.of(0, List.of()));
    }

    private static void navigation(String site) {
        var headers = example(site);
        eq(Activity.health(site, headers, "vr001x"), new Activity.Response(204,
            Map.of("Reloads", 1, "BrowserLoads", 1, "SlowFirst", 0, "SlowLoad", 100, "SlowDOM", 0)));
        eq(Activity.health(site, headers, "vb1111").counts().get("HistoryNavigations"), 1);
        Map.of("script", "ScriptErrors", "resource", "AssetErrors", "promise", "PromiseErrors")
            .forEach((code, key) -> eq(Activity.health(site, headers, code), new Activity.Response(204, Map.of(key, 1))));
    }

    private static void malformedReports(String site) {
        for (Object raw : new Object[]{"", "private-text", "email@", "vn0000\n", "vaxx10", "vn0000a", "script ", "🔥",
                null, "vr1111d", "vn1111cc", "x", "vn10x1/", "script\n"}) {
            eq(Activity.health(site, example(site), raw), new Activity.Response(400, Map.of()));
        }
    }

    private static void privacy(String site) {
        var denied = new Activity.Response(403, Map.of());
        var headers = example(site);
        Map.of("origin", "https://other.invalid", "dnt", "1", "sec-gpc", "1", "cookie", "private",
            "x-gee-health", "0", "content-type", "text/html", "sec-fetch-site", "cross-site")
            .forEach((key, value) -> eq(Activity.health(site, with(headers, key, value), "vn1111"), denied));
        for (var flag : List.of(Activity.Flag.COOKIES, Activity.Flag.QUERY, Activity.Flag.ENCODED)) {
            eq(Activity.health(site, headers, "vn1111", flag), denied);
        }
    }

    private static void restore(String site) {
        var headers = example(site);
        for (String route : List.of("guide", "story", "sources", "about", "privacy")) {
            eq(Activity.health(site, headers, route, Activity.Flag.RESTORE), new Activity.Response(200, Map.of(route, 1, "restores", 1)));
        }
        eq(Activity.health(site, headers, "entry", Activity.Flag.RESTORE), new Activity.Response(400, Map.of()));
        eq(Activity.health(site, headers, null, Activity.Flag.RESTORE), new Activity.Response(200, Map.of("restores", 1)));
    }

    static void run() {
        guestCorrelation();
        optionalFields();
        rollingWindows();
        pageAndRedact();
        pagination();
        for (String site : Activity.SITES) {
            entrySite(site);
            categories(site);
            relatedSites(site);
            widthBuckets(site);
            navigation(site);
            malformedReports(site);
            privacy(site);
            restore(site);
        }
    }

    public static void main(String[] args) {
        run();
        System.out.println("PASS 13 activity contracts");
    }
}
