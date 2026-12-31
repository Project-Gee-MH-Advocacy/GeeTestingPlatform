import java.util.*;

final class Exercises extends ServiceCases {
    private static void records() {
        var desk = new Processing().new Desk();
        var jobs = new HashMap<String,String>();
        Media.FIXTURES.forEach((sha, name) -> jobs.put(name, desk.submit(sha, true).ref.id()));
        check(desk.records().isEmpty());
        jobs.forEach((name, job) -> {
            equal(desk.poll(job), "REVIEW");
            var output = desk.preview(job);
            check(output.pages().isEmpty());
            denied(() -> desk.inline(job, 0, Access.FRIEND));
            check(!desk.inline(job, 0, "admin").isEmpty());
            if (name.equals("signal.mp3")) {
                desk.decide(job, "reject");
                denied(() -> desk.inline(job, 0, "admin"));
                return;
            }
            if (name.equals("dialogue.mp4")) {
                check(output.turns().stream().map(Media.Turn::speaker).distinct().count() >= 2);
                check(output.turns().stream().allMatch(t -> t.end() >= t.start() && t.start() >= 0));
            }
            desk.decide(job, "defer");
            denied(() -> desk.save(job, 0, Access.PROVIDER, true, "Admin"));
            var asset = desk.save(job, 0, Access.FRIEND, true, "Admin");
            denied(() -> desk.save(job, 0, Access.FRIEND, true, "Admin"));
            String id = asset.id();
            check(id.length() == 8 && !asset.pages().isEmpty() && new HashSet<>(asset.pages()).size() == asset.pages().size());
            equal(asset.timeline(), "approved");
            check(!desk.inline(id, 0, Access.FRIEND).isEmpty());
            denied(() -> desk.inline(id, 0, Access.PROVIDER));
            var updated = desk.save(id, 1, Access.COUNSEL, true, "Admin");
            check(!updated.pages().equals(asset.pages()));
            denied(() -> desk.inline(id, 1, Access.FRIEND));
            denied(() -> desk.inline(id, 0, "admin"));
            equal(desk.save(id, 2, Access.COUNSEL, false, "Admin").timeline(), null);
            denied(() -> desk.inline(id, 2, "admin"));
            desk.save(id, 3, Access.COUNSEL, true, "Admin");
            check(!desk.inline(id, 3, Access.COUNSEL).isEmpty());
        });
        equal(desk.pendingJobs(), 0L);
        equal(desk.records().size(), 24);
    }
    private static void batch() {
        var desk = new Processing().new Desk();
        var kinds = Map.of("note.txt", "text", "desk.png", "image", "pattern.mp4", "video", "signal.wav", "audio");
        var jobs = new HashSet<String>();
        for (int i = 0; i < 25; i++) kinds.forEach((file, kind) -> {
            var job = desk.submit(SourceReview.digest(Media.SAMPLES.get(file)), true).ref.id();
            check(jobs.add(job));
            equal(desk.poll(job), "REVIEW");
            equal(desk.preview(job).kind(), kind);
            check(desk.preview(job).pages().isEmpty());
        });
        equal(jobs.size(), 100);
        equal(desk.pendingJobs(), 100L);
        check(desk.records().isEmpty());
        for (var role : Access.ROLES) check(desk.index(role).isEmpty());
    }

    record Queue(boolean encrypted, List<String> mappings, int backlog) {}
    private static boolean secure(Map<String,Object> storage, List<Queue> queues) {
        return List.of("blocked", "versioning", "rotation", "tableEncrypted", "recovery").stream()
                .allMatch(key -> Boolean.TRUE.equals(storage.get(key))) && Boolean.FALSE.equals(storage.get("public"))
                && "sample".equals(storage.get("key")) && queues.size() == 4
                && queues.stream().allMatch(q -> q.encrypted && q.mappings.equals(List.of("enabled")) && q.backlog == 0);
    }
    private static void controls() {
        var storage = Map.<String,Object>of("blocked", true, "public", false, "versioning", true, "key", "sample",
                "rotation", true, "tableEncrypted", true, "recovery", true);
        var enabled = List.of("enabled");
        var queues = Collections.nCopies(4, new Queue(true, enabled, 0));
        check(secure(storage, queues));
        storage.forEach((k, v) -> {
            var changed = new HashMap<>(storage);
            changed.put(k, v instanceof Boolean flag ? !flag : "wrong");
            check(!secure(changed, queues));
        });
        check(!secure(storage, queues.subList(0, 3)));
        for (var bad : List.of(new Queue(true, enabled, 1), new Queue(false, enabled, 0), new Queue(true, List.of(), 0)))
            check(!secure(storage, Collections.nCopies(4, bad)));
    }
    private static boolean operational(String name, String state, long time, String backup) {
        return backup.equals("COMPLETED") && name.equals("AlertTest") && state.equals("ALARM") && time >= 1000;
    }
    static void register() {
        test("operator.dev_records", Exercises::records);
        test("operator.dev_batch", Exercises::batch);
        test("operator.dev_controls", Exercises::controls);
        test("operator.dev_operations", () -> {
            check(operational("AlertTest", "ALARM", 1000, "COMPLETED"));
            for (String state : List.of("RUNNING", "FAILED", "ABORTED", "EXPIRED"))
                check(!operational("AlertTest", "ALARM", 1000, state));
            check(!operational("AlertTest", "OK", 1000, "COMPLETED"));
            check(!operational("AlertTest", "ALARM", 999, "COMPLETED"));
            check(!operational("Unrelated", "ALARM", 1000, "COMPLETED"));
        });
        test("operator.dev_speech", () -> {
            var turns = Media.turns(List.of(Map.of("label", "one", "start", "0.3", "end", "0.75", "text", "hello"),
                    Map.of("label", "two", "start", "1", "end", "1.42", "text", "hi")));
            equal(turns.stream().map(Media.Turn::speaker).toList(), List.of("one", "two"));
            check(turns.stream().allMatch(t -> t.end() > t.start() && t.start() >= 0 && !t.text().isEmpty()));
        });
    }
}
