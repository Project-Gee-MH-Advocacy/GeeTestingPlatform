import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.regex.Pattern;

/** Synthetic answer series and receipts. All requests go to a supplied in-memory test client. */
final class Metrics {
    record Case(int site, int prompt) {}
    record Receipts(Map<String, Integer> counts, List<List<Object>> tests) {}

    @FunctionalInterface
    interface Client {
        Map<String, Object> getMetricData(Map<String, Object> query);
    }

    static final List<Case> CASES = List.of(new Case(0, 0), new Case(0, 2), new Case(0, 3),
        new Case(0, 4), new Case(1, 0), new Case(1, 1));
    static final List<String> MEASURES = List.of("Answers", "NoMatch", "SlowAnswer", "Friction", "AutoPass",
        "AutoWrongAnswer", "AutoUngraded", "AutoCheckError", "IntentMismatch", "WordingMismatch", "SourceMismatch");
    static final List<String> CLAIMS = List.of("ClaimAudits", "ClaimsSupported", "ClaimsContradicted",
        "ClaimsUnsubstantiated", "ClaimsMissingCondition", "ClaimsWrongNumber", "ClaimsInvalidEvidence",
        "ClaimAuditIncomplete", "NoFactualClaim", "ClaimRepliesPassed", "ClaimRepliesBlocked", "ClaimsPresented",
        "ClaimRouteBlocked");
    private static final List<String> BASE = List.of("Answers", "Confidence", "LowConfidence", "NoMatch",
        "SlowAnswer", "Friction", "RatedAnswer", "CorrectAnswer", "WrongAnswer");
    private static final List<String> CHECKS = List.of("AutoPass", "AutoWrongAnswer", "AutoUngraded",
        "AutoCheckError", "HighConfidenceMismatch", "IntentMismatch", "WordingMismatch", "SourceMismatch",
        "BugReports", "BugAnswer", "BugSource", "BugInterface", "BugOther");
    private static final Pattern LEGACY = Pattern.compile("a[0-4][01][01][0-5]");
    private static final Pattern AUDITED = Pattern.compile(LEGACY.pattern() + "7(?:[1-6]{0,12}|[89])");
    private final List<String> series;

    Metrics(boolean checks, boolean claims) {
        var names = new ArrayList<>(BASE);
        if (checks) {
            names.addAll(CHECKS);
            if (claims) names.addAll(CLAIMS);
        }
        series = List.copyOf(names);
    }

    static Metrics fromEnvironment() {
        return new Metrics("1".equals(System.getenv("GEE_LIVE_CHECKS")), "1".equals(System.getenv("GEE_LIVE_CLAIMS")));
    }

    private static void require(boolean ok) {
        if (!ok) throw new IllegalArgumentException("Invalid synthetic metrics");
    }

    private static List<?> list(Object value) {
        require(value instanceof List<?>);
        return (List<?>) value;
    }

    private static Map<?, ?> object(Object value) {
        require(value instanceof Map<?, ?>);
        return (Map<?, ?>) value;
    }

    private static double numeric(Object value) {
        require(value instanceof Integer || value instanceof Long || value instanceof Double || value instanceof Float);
        double number = ((Number) value).doubleValue();
        require(Double.isFinite(number) && number >= 0);
        return number;
    }

    List<Map<String, Object>> queries() {
        return queries(series, "LiveAnswers", "m");
    }

    private static List<Map<String, Object>> queries(List<String> names, String suite, String prefix) {
        var dimensions = List.of(Map.of("Name", "Service", "Value", "GeeGateway"),
            Map.of("Name", "Suite", "Value", suite));
        var queries = new ArrayList<Map<String, Object>>();
        for (String name : names) {
            var metric = Map.of("Namespace", "ProjectGee/Test", "MetricName", name, "Dimensions", dimensions);
            var stat = Map.of("Metric", metric, "Period", 10, "Stat", name.equals("Confidence") ? "Average" : "Sum");
            queries.add(Map.of("Id", prefix + queries.size(), "MetricStat", stat, "ReturnData", true));
        }
        return queries;
    }

    private static List<?> results(Client client, List<Map<String, Object>> queries, long start, long end) {
        var result = client.getMetricData(Map.of("MetricDataQueries", queries, "StartTime", start, "EndTime", end));
        require(result.get("NextToken") == null || "".equals(result.get("NextToken")));
        require(result.get("Messages") == null || list(result.get("Messages")).isEmpty());
        return list(result.get("MetricDataResults"));
    }

    private static int column(Map<?, ?> item, Map<Object, Integer> pending) {
        Integer column = pending.remove(item.get("Id"));
        require(column != null && "Complete".equals(item.get("StatusCode")));
        return column;
    }

    private static Map<Object, Integer> pending(List<Map<String, Object>> queries) {
        var pending = new HashMap<Object, Integer>();
        for (int i = 0; i < queries.size(); i++) pending.put(queries.get(i).get("Id"), i);
        return pending;
    }

    /** Include only complete ten-second buckets in the preceding hour. Preserve gaps as null. */
    Map<String, Object> collect(Client client, long now) {
        long end = Math.floorDiv(now, 10) * 10, start = end - 3600;
        var queries = queries();
        var pending = pending(queries);
        var points = new TreeMap<Long, List<Object>>();
        for (Object value : results(client, queries, start, end)) {
            var item = object(value);
            int col = column(item, pending);
            var stamps = list(item.get("Timestamps"));
            var values = list(item.get("Values"));
            require(stamps.size() == values.size() && stamps.size() <= 360);
            for (int i = 0; i < values.size(); i++) {
                require(stamps.get(i) instanceof Instant);
                Instant stamp = (Instant) stamps.get(i);
                long seconds = stamp.getEpochSecond();
                require(stamp.getNano() == 0 && seconds % 10 == 0 && start <= seconds && seconds < end);
                double measurement = numeric(values.get(i));
                require(measurement <= 100_000_000 && (series.get(col).equals("Confidence")
                    ? measurement <= 100 : measurement == Math.rint(measurement)));
                var row = points.computeIfAbsent(seconds, key -> {
                    var cells = new ArrayList<Object>(Collections.nCopies(series.size() + 1, null));
                    cells.set(0, key);
                    return cells;
                });
                require(row.set(1 + col, values.get(i)) == null);
            }
        }
        require(pending.isEmpty());
        return Map.of("end", end, "points", List.copyOf(points.values()));
    }

    static Optional<Map<String, Long>> observed(Client client, long start, long end) {
        return observed(client, start, end, MEASURES);
    }

    static Optional<Map<String, Long>> observed(Client client, long start, long end, List<String> measures) {
        var queries = queries(measures, "LiveValidation", "v");
        var pending = pending(queries);
        var actual = new LinkedHashMap<String, Long>();
        boolean missing = false;
        for (Object value : results(client, queries, start, end)) {
            var item = object(value);
            int col = column(item, pending);
            var values = list(item.get("Values"));
            missing |= values.isEmpty();
            long total = 0;
            for (Object raw : values) {
                double count = numeric(raw);
                require(count == Math.rint(count) && count < 0x1p63);
                total = Math.addExact(total, ((Number) raw).longValue());
            }
            actual.put(measures.get(col), total);
        }
        require(pending.isEmpty());
        return missing ? Optional.empty() : Optional.of(actual);
    }

    private static void tally(Map<String, Integer> counts, String name, boolean condition) {
        if (condition) counts.merge(name, 1, Integer::sum);
    }

    /** Return only allowlisted fields. Never include the original receipt or extra fields in reports. */
    static Receipts expected(List<Map<String, Object>> rows) {
        require(rows.size() == CASES.size());
        boolean audit = rows.stream().allMatch(row -> row.get("code") instanceof String code && code.length() >= 6);
        var totals = new LinkedHashMap<String, Integer>();
        MEASURES.forEach(name -> totals.put(name, 0));
        if (audit) CLAIMS.forEach(name -> totals.put(name, 0));
        var tests = new ArrayList<List<Object>>();
        for (int i = 0; i < CASES.size(); i++) {
            var row = rows.get(i);
            Case expected = CASES.get(i);
            require(numeric(row.get("site")) == expected.site() && numeric(row.get("id")) == expected.prompt());
            require(row.get("code") instanceof String && row.get("reference") instanceof Boolean);
            String code = (String) row.get("code");
            require((audit ? AUDITED : LEGACY).matcher(code).matches() && numeric(row.get("ms")) < 60_000);
            boolean miss = code.charAt(2) == '1', slow = code.charAt(3) == '1';
            int outcome = code.charAt(4) - '0';
            boolean wrong = outcome >= 2 && outcome <= 4;
            var test = new ArrayList<>(List.of((Object) expected.site(), expected.prompt(), outcome,
                row.get("ms"), row.get("reference")));
            tally(totals, "Answers", true);
            tally(totals, "NoMatch", miss);
            tally(totals, "SlowAnswer", slow);
            tally(totals, "Friction", miss || slow);
            tally(totals, "AutoPass", outcome == 1);
            tally(totals, "AutoWrongAnswer", wrong);
            tally(totals, "AutoUngraded", outcome == 0 || outcome == 5);
            tally(totals, "AutoCheckError", outcome == 5);
            tally(totals, "IntentMismatch", outcome == 2);
            tally(totals, "WordingMismatch", outcome == 3);
            tally(totals, "SourceMismatch", outcome == 4);
            if (audit) {
                String marks = code.substring(6);
                boolean incomplete = marks.equals("8");
                tally(totals, "ClaimAudits", true);
                for (char mark : marks.toCharArray()) {
                    if ("123456".indexOf(mark) >= 0) tally(totals, CLAIMS.get(mark - '0'), true);
                    tally(totals, "ClaimsPresented", outcome == 1 && mark == '1');
                }
                tally(totals, "ClaimAuditIncomplete", incomplete);
                tally(totals, "NoFactualClaim", marks.isEmpty());
                tally(totals, "ClaimRepliesPassed", outcome == 1 && !incomplete);
                tally(totals, "ClaimRepliesBlocked", wrong && !incomplete);
                tally(totals, "ClaimRouteBlocked", marks.equals("9"));
                test.add(marks);
            }
            tests.add(test);
        }
        return new Receipts(totals, tests);
    }

    private static void remember(Map<Long, Map<?, ?>> runs, Object value) {
        if (value == null) return;
        var record = object(value);
        Object end = record.get("end");
        require(end instanceof Long || end instanceof Integer);
        runs.put(((Number) end).longValue(), record);
    }

    static void addRun(Map<String, Object> data, Map<String, Object> report) {
        var runs = new TreeMap<Long, Map<?, ?>>(Collections.reverseOrder());
        for (Object run : list(data.getOrDefault("freeFormHistory", List.of()))) remember(runs, run);
        remember(runs, data.get("freeForm"));
        remember(runs, report);
        var history = runs.values().stream().limit(12).toList();
        data.put("freeFormHistory", history);
        data.put("freeForm", history.get(0));
    }
}
