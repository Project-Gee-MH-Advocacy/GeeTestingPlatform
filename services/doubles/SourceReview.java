import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.*;

final class SourceReview {
    private SourceReview() {}

    static final LocalDate CHECKED = LocalDate.parse("2026-01-01");
    static final int MAX_AGE_DAYS = 90;
    static String digest(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException unavailable) { throw new IllegalStateException(unavailable); }
    }
    static String fingerprint(String key, Map<String,Object> ref, Map<String,String> facts) {
        var fields = new ArrayList<>();
        for (String name : List.of("asset", "seq", "part", "url", "location", "excerpt", "directory"))
            fields.add(ref.get(name));
        fields.add(facts.get(key));
        if (key.equals("hearing")) fields.add(facts.get("panel"));
        return digest(Json.stringify(fields));
    }
    static List<String> flags(String key, Map<String,Map<String,Object>> refs, Map<String,String> facts, String expected, LocalDate today) {
        var result = new ArrayList<String>();
        var ref = refs.get(key);
        if (ref == null) result.add("Missing reference");
        else {
            if (!fingerprint(key, ref, facts).equals(expected)) result.add("Source or answer changed");
            if (refs.values().stream().anyMatch(other -> !other.equals(ref) && Objects.equals(ref.get("part"), other.get("part"))))
                result.add("Conflicting copies");
        }
        if (today.isBefore(CHECKED) || today.isAfter(CHECKED.plusDays(MAX_AGE_DAYS))) result.add("Recheck due");
        return result;
    }
}
