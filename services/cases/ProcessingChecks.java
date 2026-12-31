import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Pattern;

final class ProcessingChecks extends ServiceCases {
    private static final String DATA = Media.SAMPLES.get("note.txt");
    private static final String FRIEND = Access.FRIEND;
    private final Processing store = new Processing();
    private final Processing.Version ref = store.intake(DATA, "2026-12-30").ref;

    private void work(Processing.Version version) {
        store.tags.put(version, "NO_THREATS_FOUND");
        store.route(version);
        var message = (Map<?,?>) Json.parse(store.queues.get("text").remove());
        equal(message, Map.of("id", version.id(), "version", version.version()));
        var received = new Processing.Version((String)message.get("id"), (String)message.get("version"));
        equal(store.work("text", received), "review");
        equal(store.work("text", received), "duplicate");
    }

    private void approval() {
        work(ref);
        var grants = new ArrayList<Processing.Grant>();
        equal(store.lookup("guest", FRIEND, true, ""), List.of());
        denied(() -> store.review(ref, "Admin", List.of(new Processing.Grant("guest", Access.PROVIDER))));
        grants.add(new Processing.Grant("guest", FRIEND));
        String asset = store.review(ref, "Admin", grants);
        check(asset.length() == 8 && !asset.equals(ref.id()));
        equal(store.lookup("guest", FRIEND, true, ""), List.of(asset));
        equal(store.lookup("guest", Access.PROVIDER, true, ""), List.of());
        equal(store.lookup("guest", FRIEND, true, "2026-12-31"), List.of());
        equal(store.lookup("other", FRIEND, true, ""), List.of());
        denied(() -> store.lookup("guest", FRIEND, false, ""));
        denied(() -> store.review(ref, "Admin", List.of()));
        equal(store.approved.get(asset).pages().size(), 1);
        grants.clear();
        equal(store.lookup("guest", FRIEND, true, ""), List.of());
    }
    private void workstation() {
        var desk = store.new Desk();
        var other = store.new Desk();
        var current = desk.submit(SourceReview.digest(DATA), false).ref;
        String job = current.id();
        equal(desk.poll(job), "SCAN");
        check(desk.index(FRIEND).isEmpty());
        denied(() -> other.poll(job));
        store.tags.put(current, "THREATS_FOUND");
        equal(desk.poll(job), "QUARANTINED");
        work(current);
        desk.decide(job, "defer");
        check(desk.records().isEmpty());
        denied(() -> desk.save(job, 0, Access.PROVIDER, true, "Admin"));
        var id = desk.save(job, 0, FRIEND, true, "Admin").id();
        equal(desk.index(FRIEND), Map.of(id, 0));
        check(other.index(FRIEND).isEmpty() && desk.index(Access.PROVIDER).isEmpty());
        denied(() -> desk.save(job, 0, FRIEND, true, "Admin"));
        desk.save(id, 1, FRIEND, false, "Admin");
        check(desk.index(FRIEND).isEmpty());
        denied(() -> desk.inline(id, 1, FRIEND));
        desk.save(id, 2, FRIEND, true, "Admin");
        equal(desk.index(FRIEND), Map.of(id, 2));
        equal(desk.records().size(), 3);
    }
    private void scan() {
        denied(() -> store.route(ref));
        for (var tag : List.of("THREATS_FOUND", "UNSUPPORTED", "ACCESS_DENIED", "FAILED")) {
            store.tags.put(ref, tag);
            denied(() -> store.route(ref));
        }
        store.tags.put(ref, "NO_THREATS_FOUND");
        denied(() -> store.route(new Processing.Version(ref.id(), "old")));
        store.key = "wrong";
        denied(() -> store.route(ref));
    }
    private void misroute() {
        work(ref);
        denied(() -> store.work("audio", ref));
        denied(() -> store.intake("not allowlisted", ""));
        invalid(() -> Media.detect("\0bad"));
    }

    // Follow the xref entries and page references of the fixture instead of inspecting the render metadata alone.
    private static List<String> pages(Media.Document document) {
        String pdf = new String(document.pdf(), StandardCharsets.US_ASCII);
        check(pdf.startsWith("%PDF-1.4") && pdf.endsWith("%%EOF\n"));
        int xref = Integer.parseInt(pdf.split("startxref\n")[1].split("\n")[0]);
        String[] rows = pdf.substring(xref).split("\n");
        equal(rows[0], "xref");
        int count = Integer.parseInt(rows[1].split(" ")[1]);
        var objects = new HashMap<Integer,String>();
        for (int i = 1; i < count; i++) {
            int offset = Integer.parseInt(rows[2+i].substring(0,10));
            String object = pdf.substring(offset, pdf.indexOf("endobj", offset));
            check(object.startsWith(i + " 0 obj"));
            objects.put(i, object);
        }
        var kids = Pattern.compile("(\\d+) 0 R").matcher(objects.get(2));
        var pages = new ArrayList<String>();
        while (kids.find()) {
            String page = objects.get(Integer.valueOf(kids.group(1)));
            var contents = Pattern.compile("/Contents (\\d+) 0 R").matcher(page);
            check(contents.find());
            String stream = objects.get(Integer.valueOf(contents.group(1)));
            pages.add(stream.substring(stream.indexOf("stream\n") + 7, stream.indexOf("endstream")));
        }
        check(!pages.isEmpty() && objects.get(2).contains("/Count " + pages.size()));
        return pages;
    }
    private void render() {
        Media.FIXTURES.forEach((digest, name) -> {
            String sample = Media.SAMPLES.get(name);
            equal(SourceReview.digest(sample), digest);
            var draft = Media.render(sample, ref.id(), 0, true);
            check(draft.pageUIDs().isEmpty() && pages(draft).getFirst().contains("(DRAFT) Tj"));
            var approved = Media.render(sample, "ABCDEF01", 0, false);
            var pages = pages(approved);
            equal(approved.pageUIDs().size(), pages.size());
            for (int i = 0; i < pages.size(); i++) {
                check(pages.get(i).contains(approved.pageUIDs().get(i)));
                check(pages.get(i).contains("DO NOT SHARE OR REDISTRIBUTE"));
            }
            if (Media.detect(sample).equals("video")) equal(!Media.extract(sample).isEmpty(), name.equals("dialogue.mp4"));
        });
    }
    private void pagination() {
        var copy = Media.render("Hello\n".repeat(100), ref.id(), 0, false);
        equal(new HashSet<>(copy.pageUIDs()).size(), 3);
        equal(pages(copy).size(), 3);
        equal(copy.pageUIDs().getFirst(), Media.uid(ref.id(), 0, 1));
        check(!copy.pageUIDs().getFirst().equals(Media.uid(ref.id(), 1, 1)));
    }
    static void register() {
        test("processing.approval", () -> new ProcessingChecks().approval());
        test("processing.workstation", () -> new ProcessingChecks().workstation());
        test("processing.scan", () -> new ProcessingChecks().scan());
        test("processing.misroute", () -> new ProcessingChecks().misroute());
        test("processing.render", () -> new ProcessingChecks().render());
        test("processing.pagination", () -> new ProcessingChecks().pagination());
        test("processing.limits", () -> {
            for (Object value : Arrays.asList(0, -1, 20_000_000_001L, true, 1.5, null)) check(!Media.validSize(value));
            for (Object value : List.of(1, 19_999_999_999L, 20_000_000_000L)) check(Media.validSize(value));
        });
        test("processing.silent", () -> equal(Media.turns(List.of()), List.of()));
    }
}
