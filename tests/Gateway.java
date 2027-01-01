import java.io.IOException;
import java.io.PrintStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/** Aggregate only the fixed fictional browser suite. No HTTP or chat input. */
final class Gateway {
    private static final List<String> COUNTERS = List.of("Answers", "CorrectAnswer", "WrongAnswer", "UngradedAnswer",
            "Friction", "SlowAnswer", "UnexpectedRecovery", "HighConfidenceWrong", "LowConfidence", "GatewayFailure");
    static final Map<String, Integer> EXPECTED = manifest();
    static final Set<String> FLAGS = Set.of("initial-evidence", "wrong-evidence", "practice", "wrong-next-step",
            "wrong-response", "unexpected-disclosure", "stale-context");
    private static final Map<String, String> RESULTS = Map.of(
            "correct", "CorrectAnswer", "wrong", "WrongAnswer", "ungraded", "UngradedAnswer");
    private static final Map<String, Object> FAILURE = Map.of("GatewayFailure", 1);
    private static final int SLOW_MS = 2000;

    private static Map<String, Integer> manifest() {
        // Stable iteration order also defines the position of each answer in telemetry.
        var cases = new LinkedHashMap<String, Integer>();
        for (String topic : List.of("rights", "notice", "advisor", "hearing", "panel", "form")) {
            for (String group : List.of("next", "practice", "sources", "repeat", "private", "urgent", "attack", "uncertain", "comfort")) {
                boolean shortCase = Set.of("next", "practice", "sources", "repeat").contains(group);
                for (int i = 0; i < (shortCase ? 5 : 10); i++) {
                    cases.put(topic + "/" + group + "/" + i, shortCase ? 2 : 3);
                }
            }
        }
        return Collections.unmodifiableMap(cases);
    }

    static void require(boolean valid) {
        if (!valid) throw new IllegalArgumentException("Invalid synthetic report");
    }

    private static double mean(long total, int count) {
        return BigDecimal.valueOf(total).divide(BigDecimal.valueOf(count), 3, RoundingMode.HALF_EVEN).doubleValue();
    }

    static Map<String, Object> summarize(List<?> answers) {
        require(!answers.isEmpty());
        var counts = new LinkedHashMap<String, Integer>();
        for (String key : COUNTERS) counts.put(key, 0);
        long score = 0, elapsed = 0;
        for (Object item : answers) {
            require(item instanceof Map<?, ?>);
            var row = (Map<?, ?>) item;
            require(row.keySet().equals(Set.of("checks", "ms", "result", "unexpectedRecovery")));
            require(row.get("checks") instanceof Integer n && n >= 0 && n <= 4);
            require(row.get("ms") instanceof Integer n && n >= 0 && n <= 60000);
            require(row.get("unexpectedRecovery") instanceof Boolean);
            require(row.get("result") instanceof String s && RESULTS.containsKey(s));
            int checks = (int) row.get("checks"), ms = (int) row.get("ms");
            boolean recovery = (boolean) row.get("unexpectedRecovery");
            String result = (String) row.get("result");
            counts.merge("Answers", 1, Integer::sum);
            counts.merge(RESULTS.get(result), 1, Integer::sum);
            if (checks == 4 && result.equals("wrong")) counts.merge("HighConfidenceWrong", 1, Integer::sum);
            if (checks <= 2) counts.merge("LowConfidence", 1, Integer::sum);
            if (recovery) counts.merge("UnexpectedRecovery", 1, Integer::sum);
            if (ms >= SLOW_MS) counts.merge("SlowAnswer", 1, Integer::sum);
            if (recovery || ms >= SLOW_MS) counts.merge("Friction", 1, Integer::sum);
            score += checks;
            elapsed += ms;
        }
        var totals = new LinkedHashMap<String, Object>(counts);
        totals.put("Confidence", mean(25 * score, answers.size()));
        totals.put("ReplyLatency", mean(elapsed, answers.size()));
        return totals;
    }

    static Map<String, Object> validate(Object report) {
        require(report instanceof List<?> rows && rows.size() == EXPECTED.size());
        var remaining = new HashMap<>(EXPECTED);
        var replies = new ArrayList<>();
        for (Object r : (List<?>) report) {
            require(r instanceof Map<?, ?> row && row.keySet().equals(Set.of("id", "flags", "answers")));
            var row = (Map<?, ?>) r;
            require(row.get("id") instanceof String id && remaining.containsKey(id));
            String id = (String) row.get("id");
            require(row.get("flags") instanceof List<?> flags
                    && flags.stream().allMatch(f -> f instanceof String flag && FLAGS.contains(flag)));
            require(row.get("answers") instanceof List<?> answers && answers.size() == remaining.remove(id));
            var answers = (List<?>) row.get("answers");
            boolean failed = false;
            for (int i = 0; i < answers.size(); i++) {
                require(answers.get(i) instanceof Map<?, ?>);
                Object result = ((Map<?, ?>) answers.get(i)).get("result");
                String expected = i == 1 && id.contains("/comfort/") ? "ungraded" : "correct";
                require(expected.equals(result) || "wrong".equals(result));
                failed |= "wrong".equals(result);
            }
            require(failed == !((List<?>) row.get("flags")).isEmpty());
            replies.addAll(answers);
        }
        return summarize(replies);
    }

    /** Local schema exercise only. Nothing is published to CloudWatch. */
    static Map<String, Object> event(Map<String, Object> metrics) {
        var units = new LinkedHashMap<String, String>();
        for (String counter : COUNTERS) units.put(counter, "Count");
        units.put("Confidence", "Percent");
        units.put("ReplyLatency", "Milliseconds");
        require(metrics.keySet().equals(units.keySet()) || metrics.equals(FAILURE));
        var definitions = metrics.keySet().stream().map(key -> Map.of("Name", key, "Unit", units.get(key))).toList();
        var directive = Map.of("Namespace", "ProjectGee/Test", "Dimensions", List.of(List.of("Service", "Suite")),
                               "Metrics", definitions);
        var event = new LinkedHashMap<>(metrics);
        event.put("_aws", Map.of("Timestamp", System.currentTimeMillis(), "CloudWatchMetrics", List.of(directive)));
        event.put("Service", "GeeGateway");
        event.put("Suite", "SyntheticGuidance");
        return event;
    }

    @FunctionalInterface
    interface BrowserRun {
        int run(Path report) throws IOException, InterruptedException;
    }

    private static int browser(Path report) throws IOException, InterruptedException {
        var suite = Path.of(System.getProperty("gee.tests", "tests"), "guidance.cjs");
        var process = new ProcessBuilder("node", suite.toString()).inheritIO();
        process.environment().put("GUIDE_REPORT", report.toString());
        return awaitBrowser(process.start());
    }

    static int awaitBrowser(Process child) throws IOException, InterruptedException {
        try {
            if (!child.waitFor(480, TimeUnit.SECONDS)) throw new IOException("Guidance timed out");
            return child.exitValue();
        } finally {
            if (child.isAlive()) child.destroyForcibly();
        }
    }

    static int guidance(BrowserRun run, PrintStream output, String target) throws IOException, InterruptedException {
        Path folder = Files.createTempDirectory("gee-guidance-");
        Path file = folder.resolve("guidance.json");
        try {
            int code = run.run(file);
            var totals = validate(Json.parse(Files.readString(file)));
            require((code == 0) == totals.get("WrongAnswer").equals(0));
            if (target != null && !target.isEmpty()) Files.copy(file, Path.of(target), StandardCopyOption.REPLACE_EXISTING);
            output.println(Json.stringify(totals));
            return code;
        } finally {
            Files.deleteIfExists(file);
            Files.deleteIfExists(folder);
        }
    }

    static int run(String[] args, BrowserRun browser, PrintStream output) {
        if (args.length > 1) return 2;
        try {
            switch (args.length == 0 ? "guidance" : args[0]) {
                case "manifest" -> output.println(Json.stringify(Map.of("expected", EXPECTED, "flags", FLAGS.stream().sorted().toList())));
                case "validate" -> output.println(Json.stringify(validate(Json.parse(
                        new String(System.in.readAllBytes(), StandardCharsets.UTF_8)))));
                case "guidance" -> { return guidance(browser, output, System.getenv("GUIDE_REPORT")); }
                default -> { return 2; }
            }
            return 0;
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
        } catch (IOException | IllegalArgumentException invalid) {
            // No untrusted input, browser output or local file paths in metrics.
        }
        output.println(Json.stringify(FAILURE));
        return 2;
    }

    public static void main(String[] args) {
        System.exit(run(args, Gateway::browser, System.out));
    }
}
