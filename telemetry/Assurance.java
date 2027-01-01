import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** Closed report schemas. Never include prompts, log text or unknown fields in a dashboard. */
final class Assurance {
    final List<String> cases;
    final Set<String> flags;

    Assurance() throws IOException {
        this((Map<?,?>)Json.parse(Files.readString(Path.of("telemetry/contract.json"))));
    }

    Assurance(Map<?,?> manifest) {
        cases = ((List<?>)manifest.get("cases")).stream().map(String.class::cast).toList();
        flags = Set.copyOf(((List<?>)manifest.get("flags")).stream().map(String.class::cast).toList());
        Gateway.require(cases.size() == 132 && new HashSet<>(cases).size() == cases.size());
    }

    private static void addFlags(Map<String,Object> out, Set<String> allowed, String id, Object value) {
        Gateway.require(value instanceof List<?> list && list.stream().allMatch(f -> f instanceof String s && allowed.contains(s)));
        if (!((List<?>)value).isEmpty()) out.put(id, value);
    }

    Map<String,Object> strict(List<? extends Map<String,Object>> rows) {
        var remaining = new HashSet<>(cases);
        var failed = new LinkedHashMap<String,Object>();
        for (var row : rows) {
            Gateway.require(row.keySet().equals(Set.of("id","mode","flags")));
            Gateway.require(row.get("mode") instanceof String mode && (mode.equals("mac") || mode.equals("preset")));
            Gateway.require(row.get("id") instanceof String);
            String key = row.get("mode") + "/" + row.get("id");
            Gateway.require(remaining.remove(key));
            addFlags(failed, flags, key, row.get("flags"));
        }
        Gateway.require(remaining.isEmpty());
        return failed;
    }

    static Map<String,Object> guided(List<? extends Map<String,Object>> rows) {
        Gateway.require(rows.size() == Gateway.EXPECTED.size());
        boolean legacy = rows.stream().allMatch(r -> r.keySet().equals(Set.of("id","flags")));
        if (!legacy) Gateway.validate(rows);
        var indexed = new HashMap<String,Map<String,Object>>();
        var failed = new LinkedHashMap<String,Object>();
        for (var row : rows) {
            Gateway.require(row.get("id") instanceof String id && Gateway.EXPECTED.containsKey(id));
            String key = (String)row.get("id");
            Gateway.require(indexed.put(key,row) == null);
            addFlags(failed, Gateway.FLAGS, key, row.get("flags"));
        }
        // Older reports predate per-answer measurements. Preserve missing observations.
        if (legacy) return Map.of("guided", failed);
        var ms = new ArrayList<Integer>();
        var wrong = new ArrayList<Integer>();
        var ungraded = new ArrayList<Integer>();
        var recovery = new ArrayList<Integer>();
        var checks = new StringBuilder();
        for (String id : Gateway.EXPECTED.keySet()) {
            for (Object entry : (List<?>)indexed.get(id).get("answers")) {
                var answer = (Map<?,?>)entry;
                int i = ms.size();
                if ("wrong".equals(answer.get("result"))) wrong.add(i);
                if ("ungraded".equals(answer.get("result"))) ungraded.add(i);
                if (Boolean.TRUE.equals(answer.get("unexpectedRecovery"))) recovery.add(i);
                ms.add((Integer)answer.get("ms"));
                checks.append(answer.get("checks"));
            }
        }
        return Map.of("guided", failed, "ms", ms, "checks", checks.toString(),
                      "wrong", wrong, "ungraded", ungraded, "recovery", recovery);
    }
}
