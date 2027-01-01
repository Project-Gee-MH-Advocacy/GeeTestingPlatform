import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

final class ModelChecks extends ServiceCases {
    static Model switchedOn() {
        var model = new Model();
        check(!model.enabled);
        model.enabled = true;
        return model;
    }
    static String chat(Model model, String topic, long now) {
        return model.turn(Map.of("operation", "chat", "topic", topic), now);
    }
    static void register() {
        test("dev_sonnet.switch_and_quota", () -> {
            var model = switchedOn();
            equal(model.check(false), "ready");
            model.enabled = false;
            equal(model.check(true), "disabled");
            model.enabled = true;
            for (int quota : List.of(0, 99999)) {
                model.quota = quota;
                equal(model.check(true), "pending");
            }
            equal(model.quotaRequest, Map.of("ServiceCode", "bedrock", "QuotaCode", "L-94A31E46"));
            equal(model.calls, 0);
            equal(model.deadline, 0L);
        });
        test("dev_sonnet.boundaries", () -> {
            var model = switchedOn();
            model.logging = true;
            equal(model.check(true), "logging");
            model.destinations.add("us-east-1");
            equal(model.check(true), "routing");
            model.profile = "project-g-prod";
            invalid(() -> model.check(true));
            model.profile = "project-g-dev";
            model.model = "global.anthropic.claude-sonnet-5-5";
            invalid(() -> model.check(true));
            equal(model.calls, 0);
        });
        test("dev_sonnet.unexpected_text_withheld", () -> {
            var model = switchedOn();
            model.reply = "unexpected reply";
            equal(model.check(true), "invalid");
        });
        test("dev_sonnet.sdk_and_shared_reservation", () -> {
            var model = switchedOn();
            model.reply = "4";
            equal(model.check(true), "passed");
            equal(model.check(true), "cooldown");
            equal(model.calls, 1);
            String prompt;
            try {
                prompt = Files.readString(Path.of("doubles/prompts/activation.md")).stripTrailing();
            } catch (IOException error) {
                throw new UncheckedIOException(error);
            }
            equal(model.lastRequest, Map.of("modelId", "ca.anthropic.claude-sonnet-5-5",
                    "inferenceConfig", Map.of("maxTokens", 64),
                    "messages", List.of(Map.of("role", "user", "content", List.of(Map.of("text", prompt))))));
        });
        test("test_sonnet_watch.chat", () -> {
            var model = new Model();
            equal(chat(model, "map", 1000), "pending");
            equal(model.calls, 0);
            equal(model.watch(), "verified");
            equal(chat(model, "map", 1001), "cooldown");
            long time = 1000;
            for (var pair : Model.TOPICS.entrySet()) {
                model.reply = "What a lovely " + pair.getValue() + "!";
                equal(chat(model, pair.getKey(), time += 61), "answered");
            }
            equal(model.calls, 4);
            model.quota = 0;
            equal(chat(model, "map", 1400), "pending");
            equal(model.calls, 4);
        });
        test("test_sonnet_watch.no_caller_text", () -> {
            var model = new Model();
            invalid(() -> model.turn(Map.of("operation", "chat", "topic", "map", "text", "secret"), 1000));
            invalid(() -> chat(model, "unknown", 1000));
            invalid(() -> model.turn(Map.of("operation", "activate", "topic", "book"), 1000));
            equal(model.calls, 0);
            for (String text : List.of("Map", "<script>map</script>", "Call me at 1234567 map", "Read map.example", "Unrelated text."))
                invalid(() -> Model.checked("map", text));
        });
        test("test_sonnet_watch.wrong_model", () -> {
            var model = new Model();
            model.returnedModel = "other";
            invalid(model::watch);
            check(!model.disabled && !model.verified);
        });
        test("test_sonnet_watch.pending", () -> {
            var model = new Model();
            model.quota = 0;
            equal(model.watch(), "pending");
            check(model.calls == 0 && model.deliveries.isEmpty());
        });
        test("test_sonnet_watch.success", () -> {
            var model = new Model();
            equal(model.watch(), "verified");
            equal(model.watch(), "verified");
            equal(model.calls, 1);
            equal(model.deliveries, List.of("dev@example.invalid"));
            check(model.disabled && model.cloudEnabled(true, "DEV"));
            check(!model.cloudEnabled(false, "DEV") && !model.cloudEnabled(true, "PROD"));
        });
        test("test_sonnet_watch.invalid", () -> {
            var model = new Model();
            model.reply = "Unrelated reply.";
            invalid(model::watch);
            equal(model.watch(), "cooldown");
            check(!model.disabled && !model.verified);
        });
        test("test_sonnet_watch.no_repeat_on_delivery_error", () -> {
            var model = new Model();
            model.deliveryError = true;
            rejects(IllegalStateException.class, model::watch);
            model.deliveryError = false;
            equal(model.watch(), "verified");
            equal(model.calls, 1);
            equal(model.deliveries.size(), 1);
        });
        test("test_sonnet_watch.blocked", () -> {
            var model = new Model();
            model.logging = true;
            invalid(model::watch);
            invalid(model::watch);
            check(model.calls == 0 && model.deliveries.size() == 1 && !model.disabled);
        });
        test("test_sonnet_watch.route", () -> {
            var model = new Model();
            model.destinations.remove("synthetic-west");
            invalid(model::watch);
            equal(model.calls, 0);
        });
    }
}
