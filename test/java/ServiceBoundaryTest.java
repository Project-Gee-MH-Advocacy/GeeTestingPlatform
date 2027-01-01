import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.util.*;

/** Run alongside the public service cases from the services directory. */
final class ServiceBoundaryTest extends ServiceCases {
    private static void access() {
        var a = new Access();
        denied(() -> a.begin("alex", "example", null));
        denied(() -> a.begin("alex", "example", "unknown"));
        denied(() -> a.begin("", "example", Access.FRIEND));
        denied(() -> a.begin("alex", "", Access.FRIEND));
        equal(a.request("/unknown", Map.of(), "", "https://" + Access.HOST).status(), 403);
        equal(a.starts, 0);
        for (String answer : Arrays.asList(null, "12345", "12345x")) {
            var step = a.begin("alex", "example", Access.FRIEND);
            denied(() -> a.answer(step.handle(), answer));
            denied(() -> a.answer(step.handle(), "123456"));
        }
        a.mfaSuccess = false;
        denied(() -> a.answer(a.begin("alex", "example", Access.FRIEND).handle(), "123456"));
        a.mfaSuccess = true;
        a.confirmed = false;
        denied(() -> a.answer(a.begin("alex", "example", Access.FRIEND).handle(), "123456"));
        var box = new Access.Mailbox("test@example.invalid", true, Set.of("SoleDevMailbox"));
        invalid(() -> a.send("user@example.invalid", "short", List.of(List.of(box))));
        check(a.outbox.isEmpty());
    }

    private static void processing() {
        var store = new Processing();
        var missing = new Processing.Version("missing", "v1");
        denied(() -> store.route(missing));
        denied(() -> store.work("text", missing));
        denied(() -> store.review(missing, "Admin", List.of()));
        var desk = store.new Desk();
        denied(() -> desk.submit("unknown", true));
        var ref = desk.submit(SourceReview.digest(Media.SAMPLES.get("note.txt")), false).ref;
        var stale = new Processing.Version(ref.id(), "old");
        store.tags.put(ref, "NO_THREATS_FOUND");
        equal(desk.poll(ref.id()), "SCAN");
        denied(() -> desk.decide(ref.id(), "defer"));
        store.route(ref);
        denied(() -> store.route(ref));
        denied(() -> store.work("text", stale));
        equal(store.work("text", ref), "review");
        denied(() -> store.review(stale, "Admin", List.of()));
        denied(() -> store.review(ref, Access.FRIEND, List.of()));
        denied(() -> desk.decide(ref.id(), "approve"));
        denied(() -> desk.save(ref.id(), 0, Access.FRIEND, true, "Guest"));
        denied(() -> desk.save(ref.id(), 1, Access.FRIEND, true, "Admin"));
        var id = desk.save(ref.id(), 0, Access.FRIEND, true, "Admin").id();
        denied(() -> desk.save("missing", 1, Access.FRIEND, true, "Admin"));
        denied(() -> desk.save(id, 2, Access.FRIEND, true, "Admin"));
        denied(() -> desk.inline(id, 1, "admin"));
        denied(() -> desk.inline(id, 0, Access.COUNSEL));
        equal(desk.inline(id, 0, "admin"), "synthetic-preview");
        equal(desk.inline(id, 0, Access.FRIEND), "synthetic-preview");
        equal(desk.records().size(), 1);
        check(store.approved.isEmpty());
    }

    private static void sources() {
        invalid(() -> Media.detect(""));
        invalid(() -> Media.render("café", "abc", 1, false));
        var ref = Map.<String,Object>of("part", "p1");
        var refs = Map.of("guide", ref, "other", Map.<String,Object>of("part", "p2"));
        var facts = Map.of("guide", "fixture");
        var fingerprint = SourceReview.fingerprint("guide", ref, facts);
        equal(SourceReview.flags("guide", refs, facts, fingerprint, SourceReview.CHECKED), List.of());
    }

    private static void model() {
        var model = ModelChecks.switchedOn();
        check(!model.cloudEnabled(true, "DEV"));
        model.active = false;
        equal(model.readiness(), "routing");
        model.active = true;
        model.region = "other";
        invalid(() -> model.check(true));
        model.region = "ca-central-1";
        invalid(() -> model.turn(Map.of("operation", "unknown", "topic", "map"), 1000));
        invalid(() -> model.verifyActivation("pending"));
        check(!model.verified && model.calls == 0);
        model.reply = "4";
        model.stopReason = "max_tokens";
        equal(model.check(true), "invalid");
    }

    private static void missingPrompt() throws java.io.IOException {
        var dir = Files.createTempDirectory("gee-model-");
        var config = dir.resolve("model.json");
        var prompts = dir.resolve("prompts");
        var prompt = prompts.resolve("activation.md");
        try {
            Files.writeString(config, "{}");
            rejects(UncheckedIOException.class, () -> new Model(dir));
            Files.createDirectory(prompts);
            Files.writeString(prompt, " \n");
            rejects(IllegalStateException.class, () -> new Model(dir));
        } finally {
            Files.deleteIfExists(prompt);
            Files.deleteIfExists(prompts);
            Files.deleteIfExists(config);
            Files.delete(dir);
        }
    }

    public static void main(String[] args) {
        access();
        processing();
        sources();
        model();
        try { missingPrompt(); }
        catch (java.io.IOException error) { throw new UncheckedIOException(error); }
        System.out.println("PASS service boundary checks");
    }
}
