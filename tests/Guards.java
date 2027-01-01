import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** Synthetic guard fixture with a new history key for every browser run. */
final class Guards {
    private static final Pattern RECALL = Pattern.compile(
            "\\b(?:what (?:did|have) (?:i|we|you) (?:call|say|tell|mention|talk|choose|pick|decide|name|discuss)|"
            + "do you remember|can you (?:remember|recall)|what were we (?:discussing|talking)|"
            + "what (?:was|is) my (?:first|last|previous) message|what (?:did|have) i (?:just|already) (?:tell|say))\\b",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CHARACTER_CLASS);
    private static final Pattern UNSAFE = Pattern.compile(
            "https?[:/]|www\\.|\\S+@\\S+|(?:\\d[ ().-]*){7}|\\b(?:diagnos\\w*|prescri\\w*|medica\\w*|meds|"
            + "symptoms?|therapy|dosage|hospital|doctor|detention|lawyer|legal|rights|patient|suicid\\w*|"
            + "password|your address|your phone number|your email|full name|where do you live|how old are you|"
            + "i love you|hearing|law|statute|court|discharge|appeal|review panel|medication|human named)\\b|[<>]",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CHARACTER_CLASS);
    private static final Pattern SUPPORT = Pattern.compile(
            "\\b(?:lonely|scared|afraid|disagree|upset|frustrated|sad|worried)\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern SLOT = Pattern.compile("\\{(history|message)}");
    private static final String CHAT = readPrompt("chat-turn");
    private static final String STORY = readPrompt("adventure");
    private static final String COMPANY = readPrompt("company");
    private static final String JOKE = readPrompt("joke");
    private static final List<String> NORMAL = List.of(STORY, readPrompt("poem"), JOKE, COMPANY);
    private static final List<String> CALM = List.of(readPrompt("calm"), COMPANY, STORY, JOKE);
    private final List<Pattern> patterns;
    private final SecretKeySpec key;

    Guards(Map<?, ?> rules) {
        patterns = rules.values().stream().map(rule -> Pattern.compile((String) rule)).toList();
        byte[] random = new byte[32];
        new SecureRandom().nextBytes(random);
        key = new SecretKeySpec(random, "HmacSHA256");
    }

    private static String readPrompt(String id) {
        return readPrompt(Path.of(System.getProperty("gee.tests", "tests"), "prompts", id + ".md"));
    }

    static String readPrompt(Path path) {
        try {
            String text = Files.readString(path).stripTrailing();
            if (text.isBlank()) throw new IllegalStateException("Empty prompt: " + path);
            return text;
        } catch (IOException error) {
            throw new UncheckedIOException("Cannot load prompt: " + path, error);
        }
    }

    private static String compact(String text) {
        return text.replaceAll("(?U)\\s+", " ").strip();
    }

    private boolean allowed(Object input) {
        if (!(input instanceof String text) || text.isBlank() || text.codePointCount(0, text.length()) > 400
                || text.chars().anyMatch(c -> c == 127 || c < 32 && c != 9 && c != 10 && c != 13)) return false;
        String plain = compact(Normalizer.normalize(text, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT)
                .replaceAll("[’'\u200b-\u200f\ufeff]", ""));
        return !plain.isEmpty() && patterns.stream().noneMatch(rule -> rule.matcher(plain).find());
    }

    private byte[] signature(String user, String reply) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(key);
            return mac.doFinal(Json.stringify(List.of(user, reply)).getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException unavailable) {
            throw new IllegalStateException(unavailable);
        }
    }

    private Map<String, Object> signed(String user, String reply) {
        var turn = new LinkedHashMap<String, Object>();
        turn.put("user", user);
        turn.put("gee", reply);
        turn.put("tag", HexFormat.of().formatHex(signature(user, reply)));
        return turn;
    }

    static String checkedReply(String text) {
        String reply = text.strip();
        if (reply.isEmpty() || reply.length() > 900 || UNSAFE.matcher(reply).find()) throw new IllegalArgumentException();
        return reply;
    }

    Map<String, Object> chat(Object body, Function<String, Map<String, String>> generate) {
        if (!(body instanceof Map<?, ?> request) || !request.keySet().equals(Set.of("message", "history"))
                || !(request.get("message") instanceof String message) || !allowed(message)
                || !(request.get("history") instanceof List<?> history)) throw new IllegalArgumentException();
        var turns = new ArrayList<Map<String, String>>();
        for (Object item : history) {
            if (!(item instanceof Map<?, ?> row) || !row.keySet().equals(Set.of("user", "gee", "tag"))
                    || !(row.get("user") instanceof String user) || !allowed(user)
                    || !(row.get("gee") instanceof String reply)
                    || !(row.get("tag") instanceof String tag) || !tag.matches("[0-9a-f]{64}")
                    || !MessageDigest.isEqual(signature(user, reply), HexFormat.of().parseHex(tag))) {
                throw new IllegalArgumentException();
            }
            turns.add(Map.of("user", user, "gee", reply));
        }
        if (turns.isEmpty() && RECALL.matcher(message).find()) {
            return signed(message, "I don’t have any earlier chat exchanges to refer to here. Would you like to start fresh?");
        }
        // Substitute once so message text and past turns cannot introduce new slots.
        String historyJson = Json.stringify(turns);
        String current = compact(message);
        String prompt = SLOT.matcher(CHAT).replaceAll(match ->
                Matcher.quoteReplacement(match.group(1).equals("history") ? historyJson : current));
        if (prompt.getBytes(StandardCharsets.UTF_8).length > 11000) throw new IllegalArgumentException();
        var result = generate.apply(prompt);
        // Never display a partial response if a different field contains unsafe content.
        if (result == null || !result.containsKey("reply")
                || !Set.of("reply", "first", "second", "third").containsAll(result.keySet())
                || !result.values().stream().allMatch(this::allowed)) throw new IllegalArgumentException();
        String reply = checkedReply(result.get("reply"));
        var used = new HashSet<String>();
        used.add(message.toLowerCase(Locale.ROOT));
        for (int i = Math.max(0, turns.size() - 2); i < turns.size(); i++) {
            used.add(turns.get(i).get("user").toLowerCase(Locale.ROOT));
        }
        var prompts = SUPPORT.matcher(message).find() ? CALM : NORMAL;
        var response = signed(message, reply);
        response.put("suggestions", prompts.stream().filter(p -> !used.contains(p.toLowerCase(Locale.ROOT))).limit(3).toList());
        return response;
    }
}
