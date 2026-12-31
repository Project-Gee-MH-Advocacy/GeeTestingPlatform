import java.util.*;

/** Local stand-ins for immutable object versions, queue deliveries, grants and desk history. */
final class Processing {
    private static void allow(boolean yes) { if (!yes) throw new SecurityException(); }

    record Version(String id, String version) {}
    record Grant(String account, String role) {}
    record Asset(String id, List<Grant> grants, String event, List<String> pages) {}
    record Revision(String id, int seq, String role, boolean hasFile, String data, List<String> pages) {
        String timeline() { return hasFile ? "approved" : null; }
    }
    static final class Job {
        final Version ref;
        final String data, key, kind, event;
        String status = "SCAN";
        Job(Version ref, String data, String key, String event) {
            this.ref = ref;
            this.data = data;
            this.kind = Media.detect(data);
            this.key = key;
            this.event = event;
        }
    }
    record Preview(String kind, List<String> pages, List<Media.Turn> turns) {}

    final Map<String, Job> rows = new LinkedHashMap<>();
    final Map<Version, String> tags = new HashMap<>();
    final Map<String, Deque<String>> queues = new HashMap<>();
    final Map<String, Asset> approved = new LinkedHashMap<>();
    String key = "synthetic-key";
    Job intake(String data, String event) {
        allow(Media.FIXTURES.containsKey(SourceReview.digest(data)));
        var id = "%016X".formatted(rows.size() + 1);
        var job = new Job(new Version(id, "version-" + id), data, key, event);
        rows.put(id, job);
        return job;
    }
    void route(Version version) {
        var job = rows.get(version.id);
        allow(job != null && job.ref.equals(version) && job.key.equals(key) && job.status.equals("SCAN"));
        allow("NO_THREATS_FOUND".equals(tags.get(version)));
        var queue = queues.computeIfAbsent(job.kind, k -> new ArrayDeque<>());
        queue.add(Json.stringify(Map.of("id", version.id, "version", version.version)));
        job.status = "QUEUED";
    }
    String work(String queue, Version version) {
        var job = rows.get(version.id);
        allow(job != null && job.kind.equals(queue) && job.ref.equals(version));
        if (job.status.equals("REVIEW")) return "duplicate";
        allow(job.status.equals("QUEUED"));
        job.status = "REVIEW";
        return "review";
    }
    String review(Version ref, String actor, List<Grant> grants) {
        var job = rows.get(ref.id);
        allow(job != null && job.ref.equals(ref) && job.status.equals("REVIEW") && actor.equals("Admin"));
        allow(grants.stream().allMatch(g -> g.role.equals(Access.FRIEND)));
        String asset = "%08X".formatted(approved.size() + 1);
        var pages = Media.render(job.data, asset, 0, false).pageUIDs();
        approved.put(asset, new Asset(asset, grants, job.event, pages));
        job.status = "APPROVED";
        return asset;
    }
    List<String> lookup(String account, String role, boolean active, String start) {
        allow(active);
        return approved.values().stream().filter(a -> a.event.compareTo(start) >= 0 &&
                a.grants.contains(new Grant(account, role))).map(Asset::id).toList();
    }

    final class Desk {
        private final Map<String, Job> jobs = new HashMap<>();
        private final Map<String, List<Revision>> history = new HashMap<>();

        Job submit(String sha, boolean instant) {
            String name = Media.FIXTURES.get(sha);
            allow(name != null);
            Job job = intake(Media.SAMPLES.get(name), "");
            jobs.put(job.ref.id, job);
            if (instant) job.status = "REVIEW";
            return job;
        }
        String poll(String id) {
            Job job = jobs.get(id);
            allow(job != null);
            String tag = tags.get(job.ref);
            if (job.status.equals("SCAN") && tag != null && !tag.equals("NO_THREATS_FOUND")) return "QUARANTINED";
            return job.status;
        }
        Preview preview(String id) {
            allow(poll(id).equals("REVIEW"));
            Job job = jobs.get(id);
            var turns = Media.extract(job.data).isEmpty() ? List.<Media.Turn>of() : Media.turns(List.of(
                    Map.of("label", "a", "start", "0", "end", "1", "text", "Example"),
                    Map.of("label", "b", "start", "1", "end", "2", "text", "Reply")));
            return new Preview(job.kind, Media.render(job.data, id, 0, true).pageUIDs(), turns);
        }
        void decide(String id, String action) {
            allow(poll(id).equals("REVIEW") && Set.of("reject", "defer").contains(action));
            if (action.equals("reject")) jobs.get(id).status = "REJECTED";
        }
        Revision save(String key, int seq, String role, boolean hasFile, String actor) {
            allow(actor.equals("Admin") && Set.of(Access.FRIEND, Access.COUNSEL).contains(role));
            String data;
            if (jobs.containsKey(key)) {
                allow(poll(key).equals("REVIEW") && seq == 0);
                Job job = jobs.get(key);
                job.status = "APPROVED";
                data = job.data;
                key = "%08X".formatted(history.size() + 1);
                history.put(key, new ArrayList<>());
            } else {
                allow(history.containsKey(key) && history.get(key).size() == seq);
                data = history.get(key).getLast().data;
            }
            var item = new Revision(key, seq, role, hasFile, data, Media.render(data, key, seq, false).pageUIDs());
            history.get(key).add(item);
            return item;
        }
        Map<String,Integer> index(String role) {
            var index = new HashMap<String,Integer>();
            history.forEach((id, entries) -> {
                var item = entries.getLast();
                if (item.hasFile && item.role.equals(role)) index.put(id, item.seq);
            });
            return index;
        }
        String inline(String id, int seq, String role) {
            if (jobs.containsKey(id)) allow(role.equals("admin") && poll(id).equals("REVIEW"));
            else {
                allow(history.containsKey(id));
                Revision item = history.get(id).getLast();
                allow(item.hasFile && item.seq == seq && (role.equals("admin") || item.role.equals(role)));
            }
            return "synthetic-preview";
        }
        List<Revision> records() { return history.values().stream().flatMap(List::stream).toList(); }
        long pendingJobs() { return jobs.values().stream().filter(j -> Set.of("SCAN", "REVIEW").contains(j.status)).count(); }
    }
}
