package com.projectgee.testing;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;

public final class AgentContractTest {
    private static final String MARKER = "synthetic-private-marker";

    private AgentContractTest() {}

    public static void main(String[] args) {
        AgentContract.verify(AgentContractTest::fixture);

        for (String key : List.of("outcome", "answer", "ask", "citations", "coveragePercent")) {
            rejects(input -> {
                var reply = new HashMap<>(fixture(input));
                reply.remove(key);
                return reply;
            });
        }

        for (String key : List.of("answer", "ask", "outcome")) {
            rejects(input -> changed(input, key, MARKER));
        }
        rejects(input -> changed(input, "citations", List.of("other")));
        rejects(input -> changed(input, "coveragePercent", 99));
        rejects(input -> changed(input, "coveragePercent", 100L));
        rejects(input -> changed(input, "debug", MARKER));
        rejects(input -> null);
        rejects(input -> { throw new IllegalStateException(MARKER); });

        for (String scenario : List.of("unsupported", "missing", "stale", "unsafe", "unknown",
                                       "cancel", "timeout", "interrupted")) {
            rejects(input -> scenario.equals(input.get("scenario"))
                    ? changed(input, "answer", MARKER) : fixture(input));
            rejects(input -> scenario.equals(input.get("scenario"))
                    ? Map.of("outcome", "ready") : fixture(input));
        }

        rejects(input -> input.size() > 1 ? fixture(Map.of("scenario", "map")) : fixture(input));
        rejects(input -> input.get("scenario") instanceof String name
                ? fixture(Map.of("scenario", name.strip())) : fixture(input));
        rejects(input -> "MAP".equals(input.get("scenario"))
                ? fixture(Map.of("scenario", "map")) : fixture(input));

        AtomicInteger calls = new AtomicInteger();
        rejects(input -> input.equals(Map.of("scenario", "map")) && calls.incrementAndGet() > 1
                ? Map.of("outcome", "unavailable") : fixture(input));
        System.out.println("Gee agent consumer contract checks passed");
    }

    private static Map<String, Object> changed(Map<String, Object> input, String key, Object value) {
        var result = new HashMap<>(fixture(input));
        result.put(key, value);
        return result;
    }

    private static Map<String, Object> fixture(Map<String, Object> input) {
        if (input.size() != 1 || !(input.get("scenario") instanceof String scenario)) {
            return Map.of("outcome", "unavailable");
        }
        return switch (scenario) {
            case "map" -> Map.of(
                    "outcome", "ready",
                    "answer", "Printed maps are available at the welcome desk.",
                    "ask", "Could you explain where to find a map?",
                    "citations", List.of("guide"),
                    "coveragePercent", 100);
            case "cancel" -> Map.of("outcome", "cancelled");
            case "timeout" -> Map.of("outcome", "timed_out");
            case "interrupted" -> Map.of("outcome", "interrupted");
            default -> Map.of("outcome", "unavailable");
        };
    }

    private static void rejects(Function<Map<String, Object>, Map<String, Object>> mutant) {
        try {
            AgentContract.verify(mutant);
        } catch (AssertionError expected) {
            if (expected.getCause() != null || expected.getMessage().contains(MARKER)) {
                throw new AssertionError("Contract disclosed an adapter value");
            }
            return;
        }
        throw new AssertionError("Contract accepted a mutated response");
    }
}
