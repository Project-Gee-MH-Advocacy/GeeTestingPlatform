import java.util.*;

final class SourceChecks extends ServiceCases {
    final Map<String,Object> row = new HashMap<>(Map.of("part", "00000001", "asset", "00000002", "seq", 0,
            "url", "https://example.invalid/test", "location", "test", "excerpt", "Synthetic passage", "directory", false));
    final Map<String,Map<String,Object>> refs = new HashMap<>(Map.of("hearing", row));
    final Map<String,String> facts = new HashMap<>(Map.of("hearing", "Sample question", "panel", "Sample answer"));
    final String expected = SourceReview.fingerprint("hearing", row, facts);
    List<String> issues(int days) {
        return SourceReview.flags("hearing", refs, facts, expected, SourceReview.CHECKED.plusDays(days));
    }
    static void register() {
        test("test_advocacy.freshness", () -> {
            var c = new SourceChecks();
            equal(c.issues(90), List.of());
            for (int days : List.of(-1, 91)) equal(c.issues(days), List.of("Recheck due"));
        });
        test("test_advocacy.conflict", () -> {
            var c = new SourceChecks();
            c.refs.put("other", new HashMap<>(c.row));
            c.refs.get("other").put("seq", 1);
            check(c.issues(0).contains("Conflicting copies"));
        });
        test("test_advocacy.missing", () -> {
            var c = new SourceChecks();
            c.refs.clear();
            equal(c.issues(0), List.of("Missing reference"));
        });
        test("test_advocacy.claim_change", () -> {
            var c = new SourceChecks();
            for (String key : c.facts.keySet()) {
                String old = c.facts.put(key, "Other answer");
                check(c.issues(0).contains("Source or answer changed"));
                c.facts.put(key, old);
            }
        });
        test("test_advocacy.evidence_change", () -> {
            var c = new SourceChecks();
            for (String key : c.row.keySet()) {
                Object old = c.row.put(key, "changed");
                check(c.issues(0).contains("Source or answer changed"));
                c.row.put(key, old);
            }
        });
    }
}
