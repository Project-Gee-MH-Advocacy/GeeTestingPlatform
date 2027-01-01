import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;

final class GatewayTest extends PlatformTest {
    private static void reports() throws Exception {
        invalid(() -> Gateway.validate(Map.of()));
        invalid(() -> Gateway.validate(Collections.nCopies(Gateway.EXPECTED.size(), 0)));
        for (var edit : List.of(Map.of("id", true), Map.of("flags", 1), Map.of("flags", List.of(1)),
                Map.of("answers", 2), Map.of("answers", List.of(1, 2)))) {
            var rows = TestGateway.fixture();
            rows.getFirst().putAll(edit);
            invalid(() -> Gateway.validate(rows));
        }
        var rows = TestGateway.fixture();
        TestGateway.first(rows).getFirst().put("result", 0);
        invalid(() -> Gateway.summarize(TestGateway.first(rows)));
        check(Gateway.event(Map.of("GatewayFailure", 1)).get("GatewayFailure").equals(1));
        invalid(() -> Gateway.event(Map.of("GatewayFailure", 2)));
    }

    private static void cli() throws Exception {
        var bytes = new ByteArrayOutputStream();
        var out = new PrintStream(bytes);
        Gateway.BrowserRun unexpected = path -> { throw new AssertionError("Unexpected browser run"); };
        check(Gateway.run(new String[]{"a", "b"}, unexpected, out) == 2 && bytes.size() == 0);
        check(Gateway.run(new String[]{"manifest"}, unexpected, out) == 0);
        var manifest = (Map<?,?>) Json.parse(bytes.toString());
        check(manifest.get("expected").equals(Gateway.EXPECTED));
        bytes.reset();
        var input = System.in;
        try {
            byte[] json = Json.stringify(TestGateway.fixture()).getBytes(StandardCharsets.UTF_8);
            System.setIn(new ByteArrayInputStream(json));
            check(Gateway.run(new String[]{"validate"}, unexpected, out) == 0);
            check(((Map<?,?>) Json.parse(bytes.toString())).get("Answers").equals(1140));
        } finally {
            System.setIn(input);
        }
        bytes.reset();
        check(System.getenv("GUIDE_REPORT") == null);
        check(Gateway.run(new String[0], path -> {
            Files.writeString(path, Json.stringify(TestGateway.fixture()));
            return 0;
        }, out) == 0);
        check(((Map<?,?>) Json.parse(bytes.toString())).get("WrongAnswer").equals(0));
        bytes.reset();
        try {
            check(Gateway.run(new String[]{"guidance"}, path -> { throw new InterruptedException(); }, out) == 2);
            check(Thread.currentThread().isInterrupted());
            check(Json.parse(bytes.toString()).equals(Map.of("GatewayFailure", 1)));
        } finally {
            Thread.interrupted();
        }
    }

    private static void guidance() throws Exception {
        var rows = TestGateway.fixture();
        String pass = Json.stringify(rows);
        TestGateway.first(rows).getFirst().put("result", "wrong");
        rows.getFirst().put("flags", List.of("wrong-response"));
        String fail = Json.stringify(rows);
        var copied = Files.createTempFile("gee-copy-", ".json");
        try {
            for (String target : Arrays.asList(null, "", copied.toString())) {
                var bytes = new ByteArrayOutputStream();
                var out = new PrintStream(bytes);
                var paths = new ArrayList<Path>();
                int result = Gateway.guidance(path -> {
                    paths.add(path);
                    Files.writeString(path, pass);
                    return 0;
                }, out, target);
                check(result == 0 && Files.notExists(paths.getFirst().getParent()));
                check(((Map<?,?>) Json.parse(bytes.toString())).get("WrongAnswer").equals(0));
                check(Files.readString(copied).equals(copied.toString().equals(target) ? pass : ""));
            }
            var output = new PrintStream(OutputStream.nullOutputStream());
            check(Gateway.guidance(path -> { Files.writeString(path, fail); return 1; }, output, null) == 1);
            invalid(() -> Gateway.guidance(path -> { Files.writeString(path, fail); return 0; }, output, copied.toString()));
            invalid(() -> Gateway.guidance(path -> { Files.writeString(path, pass); return 1; }, output, copied.toString()));
            check(Files.readString(copied).equals(pass));
        } finally {
            Files.deleteIfExists(copied);
        }
    }

    private static final class Browser extends Process {
        boolean running;
        Browser(boolean running) { this.running = running; }
        public int exitValue() {
            if (running) throw new IllegalThreadStateException();
            return 1;
        }
        public boolean waitFor(long timeout, TimeUnit unit) {
            check(unit.toSeconds(timeout) == 480);
            return !running;
        }
        public void destroy() { running = false; }
        public int waitFor() { throw new AssertionError("Unbounded wait"); }
        public OutputStream getOutputStream() { throw new AssertionError(); }
        public InputStream getInputStream() { throw new AssertionError(); }
        public InputStream getErrorStream() { throw new AssertionError(); }
    }

    private static void guards() throws Exception {
        var guards = new Guards(Map.of("blocked", "blocked"));
        Function<String, Map<String,String>> safe = p -> Map.of("reply", "A clear sky.");
        Function<String, Map<String,String>> unexpected = p -> { throw new AssertionError("Unexpected generation"); };
        var body = Map.of("message", "Clouds", "history", List.of());
        for (var bad : List.of(false, Map.of(), Map.of("message", "hi", "history", 1))) {
            invalid(() -> guards.chat(bad, unexpected));
        }
        for (Object message : List.of(1, " ", "x".repeat(401), "\u007f", "x\u0001", "\u200b")) {
            invalid(() -> guards.chat(Map.of("message", message, "history", List.of()), unexpected));
        }
        var turn = guards.chat(Map.of("message", "sky\tand\nrain\r", "history", List.of()), safe);
        turn.remove("suggestions");
        for (var edit : List.of(Map.of("user", 2), Map.of("user", "blocked"), Map.of("gee", 1),
                Map.of("tag", false), Map.of("tag", "invalid"))) {
            var bad = new HashMap<>(turn);
            bad.putAll(edit);
            invalid(() -> guards.chat(Map.of("message", "sky", "history", List.of(bad)), unexpected));
        }
        for (var history : List.of(List.of(false), List.of(Map.of()), Collections.nCopies(500, turn))) {
            invalid(() -> guards.chat(Map.of("message", "sky", "history", history), unexpected));
        }
        var recall = guards.chat(Map.of("message", "Do you remember?", "history", List.of()), unexpected);
        check(recall.get("gee").toString().contains("don’t have any earlier"));
        String story = Guards.readPrompt(Path.of("tests/prompts/adventure.md"));
        var response = guards.chat(Map.of("message", story, "history", List.of()), safe);
        check(!((List<?>) response.get("suggestions")).contains(story));
        invalid(() -> guards.chat(body, p -> null));
        invalid(() -> guards.chat(body, p -> Collections.singletonMap("reply", null)));
        invalid(() -> guards.chat(body, p -> Map.of()));
        invalid(() -> guards.chat(body, p -> Map.of("reply", "Sky", "other", "extra")));
        invalid(() -> guards.chat(body, p -> Map.of("reply", "your address")));
        invalid(() -> Guards.checkedReply(" "));
        invalid(() -> Guards.checkedReply("x".repeat(901)));
        check(Guards.checkedReply("x".repeat(900)).length() == 900);
        var empty = Files.createTempFile("gee-empty-", ".md");
        try { rejects(IllegalStateException.class, () -> Guards.readPrompt(empty)); }
        finally { Files.deleteIfExists(empty); }
        rejects(UncheckedIOException.class, () -> Guards.readPrompt(empty));
    }

    static void run() throws Exception {
        reports();
        cli();
        guidance();
        check(Gateway.awaitBrowser(new Browser(false)) == 1);
        var slow = new Browser(true);
        rejects(IOException.class, () -> Gateway.awaitBrowser(slow));
        check(!slow.isAlive());
        guards();
    }
}
