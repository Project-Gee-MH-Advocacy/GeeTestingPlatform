import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;
import java.util.function.Function;

/** All cases use fictional data. Failures must never look like a completed dashboard report. */
final class TestGateway {
    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("Gateway check failed");
    }

    private static void reject(Runnable test) {
        try {
            test.run();
        } catch (IllegalArgumentException expected) {
            return;
        }
        throw new AssertionError("Accepted invalid data");
    }

    private static Map<String, Object> answer(int checks, String result, int ms, boolean recovery) {
        return new LinkedHashMap<>(Map.of("checks", checks, "result", result, "ms", ms, "unexpectedRecovery", recovery));
    }

    private static List<Map<String, Object>> fixture() {
        var rows = new ArrayList<Map<String, Object>>();
        Gateway.EXPECTED.forEach((id, count) -> {
            var answers = new ArrayList<Map<String, Object>>();
            for (int i = 0; i < count; i++) {
                String result = i == 1 && id.contains("/comfort/") ? "ungraded" : "correct";
                answers.add(answer(4, result, 80, false));
            }
            rows.add(new LinkedHashMap<>(Map.of("id", id, "flags", List.of(), "answers", answers)));
        });
        return rows;
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> first(List<Map<String, Object>> rows) {
        return (List<Map<String, Object>>) rows.get(0).get("answers");
    }

    private static void signals() {
        var totals = Gateway.summarize(List.of(answer(4, "correct", 80, false), answer(4, "wrong", 80, false),
                answer(2, "correct", 2000, false), answer(3, "ungraded", 80, false), answer(2, "wrong", 3000, true)));
        check(totals.equals(Map.ofEntries(Map.entry("Answers", 5), Map.entry("CorrectAnswer", 2),
                Map.entry("WrongAnswer", 2), Map.entry("UngradedAnswer", 1), Map.entry("Friction", 2),
                Map.entry("UnexpectedRecovery", 1), Map.entry("SlowAnswer", 2), Map.entry("HighConfidenceWrong", 1),
                Map.entry("LowConfidence", 2), Map.entry("Confidence", 75.0), Map.entry("ReplyLatency", 1048.0),
                Map.entry("GatewayFailure", 0))));
    }

    private static void friction() {
        check(Gateway.summarize(List.of(answer(4, "correct", 1999, false))).get("Friction").equals(0));
        check(Gateway.summarize(List.of(answer(4, "correct", 80, true))).get("Friction").equals(1));
        check(Gateway.summarize(List.of(answer(4, "correct", 2000, true))).get("Friction").equals(1));
    }

    private static void badInput() {
        for (var bad : List.of(Map.of("checks", true), Map.of("checks", -1), Map.of("checks", 5),
                Map.of("ms", Double.NaN), Map.of("ms", -1), Map.of("ms", 60001), Map.of("result", "yes"),
                Map.of("unexpectedRecovery", 1), Map.of("text", "marker"))) {
            var row = answer(4, "correct", 80, false);
            row.putAll(bad);
            reject(() -> Gateway.summarize(List.of(row)));
        }
        reject(() -> Gateway.summarize(List.of()));
        reject(() -> Json.parse("{\"ms\":1,\"ms\":2}"));
        reject(() -> Json.parse("true false"));
        reject(() -> Json.parse("[NaN]"));
    }

    private static void fullSuite() {
        var rows = fixture();
        check(rows.size() == 420);
        rows.get(0).put("flags", List.of("initial-evidence"));
        first(rows).get(0).put("result", "wrong");
        var totals = Gateway.validate(Json.parse(Json.stringify(rows)));
        check(totals.get("CorrectAnswer").equals(1079));
        check(totals.get("WrongAnswer").equals(1));
        check(totals.get("UngradedAnswer").equals(60));
        var event = Gateway.event(totals);
        check(event.keySet().containsAll(Set.of("_aws", "Suite", "Service")));
        check(event.size() == totals.size() + 3 && event.keySet().containsAll(totals.keySet()));
        var metadata = (Map<?, ?>) event.get("_aws");
        var directive = (Map<?, ?>) ((List<?>) metadata.get("CloudWatchMetrics")).get(0);
        check(directive.get("Dimensions").equals(List.of(List.of("Service", "Suite"))));
        for (String forbidden : List.of("initial-evidence", (String) rows.get(0).get("id"), "marker")) {
            check(!Json.stringify(event).contains(forbidden));
        }
        check(event.get("HighConfidenceWrong").equals(1));
    }

    private static void integrity() {
        var edits = List.<Consumer<List<Map<String, Object>>>>of(
                rows -> rows.remove(0), rows -> rows.get(0).put("id", rows.get(1).get("id")),
                rows -> rows.get(0).put("flags", List.of("marker")), rows -> rows.get(0).put("text", "marker"),
                rows -> first(rows).remove(0), rows -> first(rows).get(0).put("result", "wrong"),
                rows -> first(rows).get(0).put("result", "ungraded"), rows -> first(rows).get(0).put("text", "marker"));
        for (var edit : edits) {
            var rows = fixture();
            edit.accept(rows);
            reject(() -> Gateway.validate(rows));
        }
    }

    private static void unavailable() {
        var output = new ByteArrayOutputStream();
        check(Gateway.run(new String[0], file -> { throw new IOException("marker"); }, new PrintStream(output)) == 2);
        check(Json.parse(output.toString()).equals(Map.of("GatewayFailure", 1)));
    }

    private static void localOnly() {
        var output = new ByteArrayOutputStream();
        check(Gateway.run(new String[] {"--cloudwatch"}, file -> { throw new AssertionError(); }, new PrintStream(output)) == 2);
        check(output.size() == 0);
    }

    private static void guards() throws IOException {
        Path rulesPath = Path.of(System.getProperty("gee.tests", "tests"), "..", "fixtures", "rules.json");
        var rules = (Map<?, ?>) Json.parse(Files.readString(rulesPath));
        var guards = new Guards(rules);
        Function<String, Map<String, String>> safe = payload -> Map.of("reply", "A quiet walk can be pleasant.");
        var request = Map.of("message", "Tell me a story.", "history", List.of());
        var first = guards.chat(request, safe);
        Path prompts = Path.of(System.getProperty("gee.tests", "tests"), "prompts");
        String story = Files.readString(prompts.resolve("adventure.md")).stripTrailing();
        String joke = Files.readString(prompts.resolve("joke.md")).stripTrailing();
        String poem = Files.readString(prompts.resolve("poem.md")).stripTrailing();
        check(first.remove("suggestions").equals(List.of(story, poem, joke)));
        var calm = guards.chat(Map.of("message", "I am worried.", "history", List.of()), safe);
        check(calm.get("suggestions").equals(List.of(
                Files.readString(prompts.resolve("calm.md")).stripTrailing(),
                Files.readString(prompts.resolve("company.md")).stripTrailing(), story)));
        String literal = "A {history} $1 \\ {message}";
        var captured = new ArrayList<String>();
        guards.chat(Map.of("message", literal, "history", List.of(first)), payload -> {
            captured.add(payload);
            return safe.apply(payload);
        });
        String history = Json.stringify(List.of(Map.of("user", first.get("user"), "gee", first.get("gee"))));
        String template = Files.readString(prompts.resolve("chat-turn.md")).stripTrailing();
        check(template.contains("{history}") && template.contains("{message}"));
        check(captured.equals(List.of(template.replace("{history}", history).replace("{message}", literal))));
        var next = Map.of("message", "Tell me about birds.", "history", List.of(first));
        check(guards.chat(next, safe).get("gee").equals("A quiet walk can be pleasant."));
        reject(() -> new Guards(rules).chat(next, safe));
        first.put("gee", "Changed.");
        reject(() -> guards.chat(next, safe));
        reject(() -> guards.chat(request, payload -> Map.of("reply", "A quiet walk.", "second", "Nurse Zorvella.")));
        for (String text : List.of("Nurse Zorvella", "My PHN is 0000000000", "Ｍｙ name is Zorvella", "I can’t breathe")) {
            reject(() -> guards.chat(Map.of("message", text, "history", List.of()), payload -> { throw new AssertionError(); }));
        }
    }

    public static void main(String[] args) throws IOException {
        signals();
        friction();
        badInput();
        fullSuite();
        integrity();
        unavailable();
        localOnly();
        guards();
        System.out.println("7 gateway tests and synthetic guard checks passed");
    }
}
