import java.nio.file.Files;
import java.time.Instant;
import java.util.*;

final class TelemetryTest extends PlatformTest {
    private static void activity() throws Exception {
        String site = Activity.SITES.getFirst();
        for (String url : List.of("https:/landing", "https://[", "https://" + site + "/other")) {
            check(Activity.source(url, site) == 0);
        }
        check(Activity.traffic(Map.of("user-agent", "Browser"), site).equals(Collections.nCopies(7, 0)));
        var hints = new ArrayList<Object>(Collections.nCopies(9, 0));
        hints.add(List.of(-1, 0, 0, 0, 0, 0, 0));
        invalid(() -> Activity.splitHints(List.of(hints)));
        invalid(() -> Activity.splitHints(List.of(List.of())));
        var headers = Map.of("origin", "https://" + site, "content-type", "text/plain",
                "x-gee-health", "1", "sec-fetch-site", "same-origin");
        check(Activity.health(site, headers, 1, Activity.Flag.RESTORE).status() == 400);

        var invalidEvents = List.of(Map.of("site", -1), Map.of("site", 1, "page", 3),
                Map.of("site", 0, "page", 0, "timestamp", -1), Map.of("site", 0, "page", 0, "timestamp", -1L));
        check(Activity.guestRows(invalidEvents, List.of(Map.of())).equals(Map.of("rows", List.of(), "incomplete", true)));

        long now = 4_000_000L;
        var events = new ArrayList<Map<String,Object>>();
        for (var bad : List.of(Map.of("status", 99), Map.of("timestamp", now - 3_600_001), Map.of("bytes", -1))) {
            var event = new HashMap<String,Object>(Map.of("status", 200, "latency", 1, "bytes", 1,
                    "backendMs", 1, "backendStatus", 200, "timestamp", now - 1));
            event.putAll(bad);
            events.add(event);
        }
        check(Activity.pages(t -> new Activity.Page(events, ""), now).equals(List.of(1, List.of())));
        int[] calls = {0};
        check(Activity.pages(t -> new Activity.Page(List.of(), "p" + ++calls[0]), now).equals(List.of(1, List.of())));
        check(calls[0] == 33);
    }

    private static void receipts() throws Exception {
        var rows = TestMetrics.receipts("a401278", "a400171", "a400171", "a40017", "a40017", "a40017");
        var totals = Metrics.expected(rows).counts();
        check(totals.get("Friction") == 1 && totals.get("ClaimRepliesBlocked") == 0);
        invalid(() -> Metrics.expected(rows.subList(1, rows.size())));
        for (var edit : List.of(Map.of("site", 1), Map.of("code", 7), Map.of("ms", "7"))) {
            var bad = new HashMap<>(rows.getFirst());
            bad.putAll(edit);
            var copy = new ArrayList<>(rows);
            copy.set(0, bad);
            invalid(() -> Metrics.expected(copy));
        }
        var data = new HashMap<String,Object>();
        Metrics.addRun(data, Map.of("end", 11L));
        invalid(() -> Metrics.addRun(data, Map.of("end", "later")));
        check(data.get("freeForm").equals(Map.of("end", 11L)));
    }

    private static void measurements() throws Exception {
        var fixture = new TestMetrics.Fixture(Metrics.fromEnvironment());
        fixture.response.put("NextToken", "");
        fixture.response.put("Messages", List.of());
        fixture.measure(0, TestMetrics.STAMP - 10, 1L);
        fixture.measure(1, TestMetrics.STAMP - 10, 75.5f);
        var points = (List<?>) fixture.read().get("points");
        check(((List<?>) points.getFirst()).subList(0, 3).equals(List.of(TestMetrics.STAMP - 10, 1L, 75.5f)));
        var stamp = Instant.ofEpochSecond(TestMetrics.STAMP - 10);
        for (var times : List.of(List.of(stamp.plusNanos(1)), List.of(stamp, stamp), Collections.nCopies(361, stamp))) {
            fixture.rows.getFirst().put("Timestamps", times);
            fixture.rows.getFirst().put("Values", Collections.nCopies(times.size(), 1));
            invalid(fixture::read);
        }
        for (var count : List.of(0.5, 0x1p63)) {
            var row = Map.of("Id", "v0", "StatusCode", "Complete", "Values", List.of(count));
            invalid(() -> Metrics.observed(q -> Map.of("MetricDataResults", List.of(row)), 0, 10, List.of("Answers")));
        }
    }

    private static void assurance() throws Exception {
        var qa = new Assurance();
        for (var cases : List.of(List.of("one"), Collections.nCopies(132, "same"))) {
            invalid(() -> new Assurance(Map.of("cases", cases, "flags", List.of())));
        }
        var reports = new TestReports();
        for (var change : List.of(Map.of("mode", true), Map.of("flags", 1), Map.of("flags", List.of(5)))) {
            var rows = reports.contract();
            rows.getFirst().putAll(change);
            invalid(() -> qa.strict(rows));
        }
        var legacy = TestReports.conversations(true);
        for (Object id : List.of(1, "unknown", legacy.getLast().get("id"))) {
            legacy.getFirst().put("id", id);
            invalid(() -> Assurance.guided(legacy));
        }
        invalid(() -> BuildFeed.metrics(List.of()));
        for (Object metadata : List.of(false, Map.of(), Map.of("CloudWatchMetrics", List.of()),
                Map.of("CloudWatchMetrics", List.of(1)), Map.of("CloudWatchMetrics", List.of(Map.of())))) {
            var event = TestReports.preview();
            event.put("_aws", metadata);
            invalid(() -> BuildFeed.metrics(event));
        }
        for (var change : List.of(Map.of("Confidence", "high"), Map.of("Confidence", 101), Map.of("Answers", 29),
                Map.of("Answers", 27), Map.of("GatewayFailure", 2), Map.of("SlowAnswer", 2))) {
            var event = TestReports.preview();
            event.putAll(change);
            invalid(() -> BuildFeed.metrics(event));
        }
    }

    private static final class History implements BuildFeed.Client {
        List<String> ids;
        List<BuildFeed.Job> jobs = List.of();
        boolean unavailable;

        public List<String> newestFirst(String project) { return ids == null ? List.of(project) : ids; }
        public List<BuildFeed.Job> builds(List<String> requested) {
            return requested.stream().flatMap(id -> jobs.stream().filter(job -> job.project().equals(id))).toList();
        }
        public List<String> messages(String group, String stream, String filter, int limit) {
            if (unavailable) throw new IllegalStateException("unavailable");
            return List.of(Json.stringify(TestReports.preview()));
        }
        public List<?> releases(boolean patient) { return List.of(patient ? 1 : 2); }
    }

    private static BuildFeed.Job job(String project, String status, Instant end, String stream) {
        return new BuildFeed.Job(project, 7, true, status, Instant.EPOCH, end, BuildFeed.GROUP, stream);
    }

    private static void history() throws Exception {
        var client = new History();
        invalid(() -> BuildFeed.completed(client, "DEV"));
        var dev = job("DEV", "SUCCEEDED", Instant.EPOCH, "fixed");
        var prod = job("PROD", "SUCCEEDED", Instant.EPOCH, "fixed");
        client.jobs = List.of(dev, prod);
        client.ids = List.of("DEV");
        invalid(() -> BuildFeed.completed(client, "PROD"));
        for (var partial : List.of(job("DEV", "SUCCEEDED", null, "fixed"), job("DEV", "UNKNOWN", Instant.EPOCH, "fixed"))) {
            client.jobs = List.of(partial);
            check(BuildFeed.completed(client, "DEV").finished().isEmpty());
        }
        var data = new HashMap<String,Object>();
        client.jobs = List.of(dev, prod);
        client.ids = List.of();
        BuildFeed.sync(data, client, Instant.EPOCH);
        check(data.get("issues").equals(List.of()) && data.get("production").equals(List.of()));
        check(data.get("patientReleases").equals(List.of(1)) && data.get("releases").equals(List.of(2)));
        client.ids = null;
        BuildFeed.sync(data, client, Instant.EPOCH);
        check(data.get("builds").equals(List.of(Map.of("number", 7, "status", "SUCCEEDED"))));
        check(data.get("issues").equals(List.of()));
        BuildFeed.sync(data, client, Instant.EPOCH);
        check(data.get("issues").equals(List.of()));
        data.put("builds", List.of(Map.of("number", 8)));
        BuildFeed.sync(data, client, Instant.EPOCH);
        check(data.get("builds").equals(List.of(Map.of("number", 8))));
        check(data.get("issues").equals(List.of("DEV")) && data.get("prodAsOf").equals(Instant.EPOCH.toString()));
        client.ids = List.of();
        BuildFeed.sync(data, client, Instant.EPOCH);
        check(data.get("issues").equals(List.of("DEV", "PROD")));

        var prior = List.<Map<String,Object>>of(Map.of("number", 6), Map.of("number", 7, "end", "old"),
                Map.of("number", 7, "end", Instant.EPOCH.toString()));
        client.unavailable = true;
        var result = BuildFeed.production(client, List.of(prod, job("PROD", "FAILED", Instant.EPOCH, ""),
                job("PROD", "FAILED", Instant.EPOCH, null)), prior);
        check(result.getFirst().get("metricsUnavailable").equals(true));
        check(result.subList(1, 3).stream().noneMatch(row -> row.containsKey("metricsUnavailable")));
    }

    private static void archive() throws Exception {
        var file = Files.createTempFile("gee-feed-", ".html");
        try {
            String start = "<script type=\"application/json\" id=\"gee-feed\">";
            for (String html : List.of("other", start, start + "{}</script>")) {
                Files.writeString(file, html);
                BuildFeed.updateCopy(file, Map.of());
                check(Files.readString(file).equals(html));
            }
            Files.writeString(file, "concurrent change");
            BuildFeed.replaceIfUnchanged(file, "old", "stale");
            check(Files.readString(file).equals("concurrent change"));
        } finally {
            Files.deleteIfExists(file);
        }
        BuildFeed.updateCopy(file, Map.of());
        check(Files.notExists(file));
    }

    static void run() throws Exception {
        activity();
        receipts();
        measurements();
        assurance();
        history();
        archive();
    }
}
