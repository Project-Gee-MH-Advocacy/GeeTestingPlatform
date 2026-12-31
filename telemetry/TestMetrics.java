import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;

/** Four receipt checks and five answer-series checks, using only in-memory clients. */
final class TestMetrics {
    private static final long STAMP = 1_700_000_000L;
    private static final Metrics BASE = new Metrics(false, false);

    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("Unexpected synthetic metric result");
    }

    private static void reject(Runnable action) {
        try {
            action.run();
            throw new AssertionError("Invalid metric was accepted");
        } catch (IllegalArgumentException expected) {
            // Closed failure on malformed reports.
        }
    }

    private static List<Map<String, Object>> receipts(String... codes) {
        var rows = new ArrayList<Map<String, Object>>();
        for (int i = 0; i < Metrics.CASES.size(); i++) {
            Metrics.Case test = Metrics.CASES.get(i);
            rows.add(new HashMap<>(Map.of("site", test.site(), "id", test.prompt(), "code", codes[i],
                "ms", 7.2, "reference", true, "privateField", "discard")));
        }
        return rows;
    }

    private static void claimReceipts() {
        var rows = receipts("a40017111", "a40017111", "a40017111", "a21007", "a40017111", "a40017111");
        var result = Metrics.expected(rows);
        var counts = result.counts();
        check(counts.get("ClaimAudits") == 6 && counts.get("ClaimsSupported") == 15
            && counts.get("ClaimsPresented") == 15 && counts.get("ClaimRepliesPassed") == 5
            && counts.get("NoFactualClaim") == 1 && result.tests().get(0).get(5).equals("111"));
        var varied = Metrics.expected(receipts("a400178", "a400279", "a40037123456", "a40047", "a40057", "a20007"));
        check(varied.counts().get("ClaimRouteBlocked") == 1 && varied.counts().get("ClaimAuditIncomplete") == 1
            && varied.counts().get("ClaimsPresented") == 0 && varied.counts().get("ClaimRepliesBlocked") == 3);
        for (String invalid : List.of("a4001", "a400171111111111111", "a4001781", "a400177")) {
            rows.get(0).put("code", invalid);
            reject(() -> Metrics.expected(rows));
        }
    }

    private static void history() {
        var data = new HashMap<String, Object>();
        data.put("freeForm", Map.of("end", 10));
        data.put("production", List.of("unchanged"));
        Metrics.addRun(data, Map.of("end", 5));
        check(data.get("freeForm").equals(Map.of("end", 10)));
        for (int end = 11; end < 23; end++) Metrics.addRun(data, Map.of("end", end));
        Metrics.addRun(data, Map.of("end", 22, "counts", Map.of()));
        var ends = ((List<?>) data.get("freeFormHistory")).stream().map(row -> ((Map<?, ?>) row).get("end")).toList();
        check(ends.equals(IntStream.range(0, 12).map(i -> 22 - i).boxed().toList()));
        check(data.get("freeForm").equals(Map.of("end", 22, "counts", Map.of())));
        check(data.get("production").equals(List.of("unchanged")));
    }

    private static void scope(Map<?, ?> query, String suite, String name) {
        var stat = (Map<?, ?>) query.get("MetricStat");
        var metric = (Map<?, ?>) stat.get("Metric");
        check(query.get("ReturnData").equals(true) && stat.get("Period").equals(10));
        check(metric.get("Namespace").equals("ProjectGee/Test") && metric.get("MetricName").equals(name));
        check(metric.get("Dimensions").equals(List.of(Map.of("Name", "Service", "Value", "GeeGateway"),
            Map.of("Name", "Suite", "Value", suite))));
        check(stat.get("Stat").equals(name.equals("Confidence") ? "Average" : "Sum"));
    }

    private static void validationScope() {
        var results = new ArrayList<Map<String, Object>>();
        for (int i = 0; i < Metrics.MEASURES.size(); i++)
            results.add(new HashMap<>(Map.of("Id", "v" + i, "StatusCode", "Complete", "Values", List.of(1, 2))));
        Metrics.Client client = request -> {
            check(request.get("StartTime").equals(100L) && request.get("EndTime").equals(120L));
            List<?> queries = (List<?>) request.get("MetricDataQueries");
            check(queries.size() == Metrics.MEASURES.size());
            for (int i = 0; i < queries.size(); i++)
                scope((Map<?, ?>) queries.get(i), "LiveValidation", Metrics.MEASURES.get(i));
            return Map.of("MetricDataResults", results);
        };
        var observed = Metrics.observed(client, 100, 120).orElseThrow();
        check(observed.size() == Metrics.MEASURES.size() && Metrics.MEASURES.stream().allMatch(k -> observed.get(k) == 3));
        results.get(0).put("Values", List.of());
        check(Metrics.observed(client, 100, 120).isEmpty());
        results.get(0).put("StatusCode", "PartialData");
        reject(() -> Metrics.observed(client, 100, 120));
    }

    private static void outcomes() {
        var rows = receipts("a4001", "a4002", "a4003", "a2110", "a4004", "a4005");
        var result = Metrics.expected(rows);
        check(result.counts().equals(Map.ofEntries(Map.entry("Answers", 6), Map.entry("NoMatch", 1),
            Map.entry("SlowAnswer", 1), Map.entry("Friction", 1), Map.entry("AutoPass", 1),
            Map.entry("AutoWrongAnswer", 3), Map.entry("AutoUngraded", 2), Map.entry("AutoCheckError", 1),
            Map.entry("IntentMismatch", 1), Map.entry("WordingMismatch", 1), Map.entry("SourceMismatch", 1))));
        check(!result.tests().toString().contains("discard"));
        for (var bad : List.of(Map.of("code", "a400"), Map.of("ms", Double.NaN), Map.of("id", 999),
                Map.of("reference", "yes"), Map.of("ms", 60_000))) {
            var invalid = new ArrayList<>(rows);
            invalid.set(0, new HashMap<>(rows.get(0)));
            invalid.get(0).putAll(bad);
            reject(() -> Metrics.expected(invalid));
        }
    }

    private static final class Fixture implements Metrics.Client {
        final List<Map<String, Object>> rows = new ArrayList<>();
        final Map<String, Object> response = new HashMap<>();
        final Metrics metrics;

        Fixture(Metrics metrics) {
            this.metrics = metrics;
            for (var query : metrics.queries()) {
                rows.add(new HashMap<>(Map.of("Id", query.get("Id"), "StatusCode", "Complete",
                    "Timestamps", List.of(), "Values", List.of())));
            }
            response.put("MetricDataResults", rows);
        }

        @Override public Map<String, Object> getMetricData(Map<String, Object> request) {
            check(request.get("StartTime").equals(STAMP - 3600) && request.get("EndTime").equals(STAMP));
            check(request.get("MetricDataQueries").equals(metrics.queries()));
            return response;
        }

        void measure(int index, long seconds, Number value) {
            rows.get(index).putAll(Map.of("Timestamps", List.of(Instant.ofEpochSecond(seconds)),
                "Values", List.of(value), "Label", "discard this"));
        }

        Map<String, Object> read() {
            return metrics.collect(this, STAMP + 4);
        }
    }

    private static void verifyQueries(Metrics metrics, String expected) {
        String[] names = expected.split(" ");
        var queries = metrics.queries();
        check(queries.size() == names.length);
        for (int i = 0; i < names.length; i++) {
            check(queries.get(i).get("Id").equals("m" + i));
            scope(queries.get(i), "LiveAnswers", names[i]);
        }
    }

    private static final String STANDARD =
        "Answers Confidence LowConfidence NoMatch SlowAnswer Friction RatedAnswer CorrectAnswer WrongAnswer";
    private static final String EXTENDED = STANDARD + " AutoPass AutoWrongAnswer AutoUngraded AutoCheckError "
        + "HighConfidenceMismatch IntentMismatch WordingMismatch SourceMismatch BugReports BugAnswer BugSource BugInterface BugOther";

    private static void claimSeries() {
        verifyQueries(new Metrics(true, true), EXTENDED + " ClaimAudits ClaimsSupported ClaimsContradicted "
            + "ClaimsUnsubstantiated ClaimsMissingCondition ClaimsWrongNumber ClaimsInvalidEvidence ClaimAuditIncomplete "
            + "NoFactualClaim ClaimRepliesPassed ClaimRepliesBlocked ClaimsPresented ClaimRouteBlocked");
    }

    private static void fixedScope() {
        check(new Fixture(BASE).read().equals(Map.of("end", STAMP, "points", List.of())));
        verifyQueries(BASE, STANDARD);
        verifyQueries(new Metrics(false, true), STANDARD);
    }

    private static void ratings() {
        var client = new Fixture(BASE);
        Number[] values = {4, 62.5, 2, 0, 1, 1, 3, 1, 2};
        for (int i = 0; i < values.length; i++) client.measure(i, STAMP - (i >= 6 ? 10 : 20), values[i]);
        Collections.reverse(client.rows);
        check(client.read().get("points").equals(List.of(
            Arrays.asList(STAMP - 20, 4, 62.5, 2, 0, 1, 1, null, null, null),
            Arrays.asList(STAMP - 10, null, null, null, null, null, null, 3, 1, 2))));
    }

    private static void automaticChecks() {
        var metrics = new Metrics(true, false);
        verifyQueries(metrics, EXTENDED);
        var client = new Fixture(metrics);
        Number[] values = {4, 85, 1, 1, 0, 1, null, null, null, 2, 1, 1, 0, 1, 0, 0, 1, 2, 0, 1, 1, 0};
        for (int i = 0; i < values.length; i++) if (values[i] != null) client.measure(i, STAMP - 10, values[i]);
        Collections.reverse(client.rows);
        var expected = new ArrayList<Number>();
        expected.add(STAMP - 10);
        Collections.addAll(expected, values);
        check(client.read().get("points").equals(List.of(expected)));
    }

    private static void rejectPartial() {
        var client = new Fixture(BASE);
        var original = new HashMap<>(client.rows.get(0));
        for (var change : List.of(Map.of("StatusCode", "PartialData"), Map.of("Id", "unknown"), Map.of("Id", "m1"),
                Map.of("Values", List.of(1)))) {
            client.rows.get(0).putAll(change);
            reject(client::read);
            client.rows.set(0, new HashMap<>(original));
        }
        for (Number bad : List.of(-1, Double.NaN, Double.POSITIVE_INFINITY, 0.5, 100_000_001)) {
            client.measure(0, STAMP - 10, bad);
            reject(client::read);
        }
        for (long bad : List.of(STAMP, STAMP - 1, STAMP - 3610)) {
            client.measure(0, bad, 1);
            reject(client::read);
        }
        client.measure(0, STAMP - 3600, 1);
        client.measure(1, STAMP - 10, 101);
        reject(client::read);
        client.measure(1, STAMP - 10, 100);
        client.read();
        client.response.put("NextToken", "more");
        reject(client::read);
        client.response.remove("NextToken");
        client.response.put("Messages", List.of("partial"));
        reject(client::read);
        client.response.remove("Messages");
        client.rows.remove(0);
        reject(client::read);
    }

    static void run() {
        claimReceipts();
        history();
        validationScope();
        outcomes();
        claimSeries();
        fixedScope();
        ratings();
        automaticChecks();
        rejectPartial();
    }

    public static void main(String[] args) {
        run();
        System.out.println("PASS 9 receipt and answer-series checks");
    }
}
