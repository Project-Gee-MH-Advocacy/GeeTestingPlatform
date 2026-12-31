package com.projectgee.testing;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/** Offline consumer contract for the synthetic Project Gee development handler. */
public final class AgentContract {
    private static final Map<String, Object> READY = Map.of(
            "outcome", "ready",
            "answer", "Printed maps are available at the welcome desk.",
            "ask", "Could you explain where to find a map?",
            "citations", List.of("guide"),
            "coveragePercent", 100);
    private static final Map<String, Object> UNAVAILABLE = Map.of("outcome", "unavailable");

    private AgentContract() {}

    /**
     * Exercise one reusable, bounded synchronous adapter with deterministic synthetic maps.
     * Throws AssertionError on the first mismatch. Only static case labels enter diagnostics.
     */
    public static void verify(Function<Map<String, Object>, Map<String, Object>> invoke) {
        check(invoke, "ready", request("map"), READY);
        for (String scenario : List.of("unsupported", "missing", "stale", "unsafe", "unknown")) {
            check(invoke, scenario, request(scenario), UNAVAILABLE);
        }
        check(invoke, "cancel", request("cancel"), Map.of("outcome", "cancelled"));
        check(invoke, "timeout", request("timeout"), Map.of("outcome", "timed_out"));
        check(invoke, "interrupted", request("interrupted"), Map.of("outcome", "interrupted"));

        check(invoke, "empty", Map.of(), UNAVAILABLE);
        check(invoke, "wrong key", Map.of("topic", "map"), UNAVAILABLE);
        check(invoke, "extra field", Map.of("scenario", "map", "extra", true), UNAVAILABLE);
        check(invoke, "number", Map.of("scenario", 1), UNAVAILABLE);
        check(invoke, "null value", Collections.singletonMap("scenario", null), UNAVAILABLE);
        check(invoke, "whitespace", request(" map "), UNAVAILABLE);
        check(invoke, "case", request("MAP"), UNAVAILABLE);
        check(invoke, "recovery", request("map"), READY);
    }

    private static Map<String, Object> request(String scenario) {
        return Map.of("scenario", scenario);
    }

    private static void check(Function<Map<String, Object>, Map<String, Object>> invoke, String label,
                              Map<String, Object> input, Map<String, Object> expected) {
        boolean matches;
        try {
            matches = expected.equals(invoke.apply(input));
        } catch (RuntimeException | AssertionError failure) {
            // An adapter may include unreviewed data in its message or cause.
            throw new AssertionError("Agent invocation failed for " + label);
        }
        if (!matches) {
            throw new AssertionError("Agent response mismatch for " + label);
        }
    }
}
