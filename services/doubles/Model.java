import java.util.*;
import java.util.regex.Pattern;
import java.nio.file.*;

final class Model {
    static final String PROFILE = "ca.anthropic.claude-sonnet-5-5";
    private final String activationPrompt;
    static final Map<String,String> TOPICS = Map.of("map", "map", "quiet", "quiet", "book", "sea");
    private static final Set<String> EXPECTED = Set.of("synthetic-central", "synthetic-west");
    final Set<String> destinations = new HashSet<>(EXPECTED);
    final Set<String> sent = new HashSet<>();
    final List<String> deliveries = new ArrayList<>();
    String region = "ca-central-1", profile = "project-g-dev", model, returnedModel = PROFILE;
    String reply = "Could I have a printed map, please?", stopReason = "end_turn";
    boolean enabled, active = true, logging, verified, disabled, deliveryError;
    int quota = 100_000, calls;
    long deadline;
    Map<String, ?> lastRequest, quotaRequest;

    Model() {
        this(Path.of("doubles"));
    }
    Model(Path fixtures) {
        try {
            var config = (Map<?,?>) Json.parse(Files.readString(fixtures.resolve("model.json")));
            activationPrompt = Files.readString(fixtures.resolve("prompts/activation.md")).stripTrailing();
            if (activationPrompt.isBlank()) throw new IllegalStateException("Empty activation prompt");
            model = (String) config.get("modelId");
            enabled = (boolean) config.get("enabled");
        } catch (java.io.IOException error) { throw new java.io.UncheckedIOException(error); }
    }
    String readiness() {
        if (!active || !destinations.equals(EXPECTED)) return "routing";
        quotaRequest = Map.of("ServiceCode", "bedrock", "QuotaCode", "L-94A31E46");
        if (quota < 100_000) return "pending";
        return logging ? "logging" : "ready";
    }
    private synchronized boolean reserve(long now) {
        if (now < deadline) return false;
        deadline = now + 61;
        return true;
    }
    String check(boolean run) {
        if (!region.equals("ca-central-1") || !profile.equals("project-g-dev") || !model.equals(PROFILE))
            throw new IllegalArgumentException();
        String state = readiness();
        if (!state.equals("ready")) return state;
        if (!enabled) return "disabled";
        if (!run) return "ready";
        if (!reserve(1000)) return "cooldown";
        lastRequest = Map.of("modelId", model, "inferenceConfig", Map.of("maxTokens", 64),
                "messages", List.of(Map.of("role", "user", "content", List.of(Map.of("text", activationPrompt)))));
        calls++;
        return reply.equals("4") && stopReason.equals("end_turn") ? "passed" : "invalid";
    }
    static String checked(String topic, String text) {
        String lower = text.toLowerCase(Locale.ROOT);
        if (!text.matches("[a-zA-Z ,.!?']{10,350}") || lower.matches(".*[a-z][.][a-z].*") ||
                !Pattern.compile("[a-z]+").matcher(lower).results().anyMatch(m -> m.group().equals(TOPICS.get(topic))))
            throw new IllegalArgumentException();
        return text;
    }
    String turn(Map<String, String> event, long now) {
        String operation = event.get("operation"), topic = event.get("topic");
        if (!event.keySet().equals(Set.of("operation", "topic")) || !TOPICS.containsKey(topic) ||
                !(operation.equals("chat") || (operation.equals("activate") && topic.equals("map"))))
            throw new IllegalArgumentException();
        String state = readiness();
        if (!state.equals("ready")) return state;
        if (!verified && operation.equals("chat")) return "pending";
        if (!reserve(now)) return "cooldown";
        calls++;
        checked(topic, reply);
        return "answered";
    }
    boolean cloudEnabled(boolean activation, String environment) {
        return activation && environment.equals("DEV") && verified;
    }
    private void notifyOwner(String outcome) {
        if (sent.contains(outcome)) return;
        if (deliveryError) throw new IllegalStateException();
        deliveries.add("dev@example.invalid");
        sent.add(outcome);
    }
    void verifyActivation(String result) {
        if (!result.equals("answered") || !PROFILE.equals(returnedModel)) throw new IllegalArgumentException();
        verified = true;
    }
    String watch() {
        if (!verified) {
            try {
                String state = readiness();
                if (state.equals("pending")) return state;
                if (!state.equals("ready")) throw new IllegalArgumentException();
                String result = turn(Map.of("operation", "activate", "topic", "map"), 1000);
                if (result.equals("cooldown")) return result;
                verifyActivation(result);
            } catch (IllegalArgumentException failure) {
                notifyOwner("blocked");
                throw failure;
            }
        }
        notifyOwner("verified");
        disabled = true;
        return "verified";
    }
}
