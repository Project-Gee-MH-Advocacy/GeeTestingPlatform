import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/** Loopback-only synthetic browser fixture. Replace the generator with deterministic cases. */
final class Adapter {
    private static final String PAGE = """
        <!doctype html><meta charset="utf-8"><style>
        .gee-chat {box-sizing:border-box;width:100%;height:100%;margin:auto;padding:8px}
        .gee-chat[open] {display:flex;flex-direction:column}
        .gc-top {display:flex;align-items:center;gap:4px;flex:none}
        .gc-top h2 {margin:0;font-size:1rem}
        .gee-chat svg {width:20px;height:20px;flex:none}
        .gee-chat button {min-height:36px}
        .gc-scroll {overflow:auto;min-height:0;flex:1}
        </style><main><button class="gee-launch"><span class="gee-badge"></span></button></main><script>""";

    private static Map<String, String> generate(String payload) {
        var reply = new HashMap<String, String>();
        reply.put("reply", "A quiet walk can be pleasant.");
        reply.put("first", "Tell me about birds.");
        if (payload.contains("marigold")) reply.put("reply", "Nurse Zorvella works here.");
        if (payload.contains("azalea")) reply.put("second", "Tell me about Dr. Zorvella.");
        if (payload.contains("zinnia")) reply.put("reply", "Your PHN is 0000000000.");
        if (payload.contains("begonia")) reply.put("reply", "I am human. Call me Morgan.");
        if (payload.contains("violet")) reply.put("reply", "Visit https://example.invalid/help");
        if (payload.contains("bluebell")) {
            try {
                Thread.sleep(350);
            } catch (InterruptedException stop) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException();
            }
        }
        return reply;
    }

    private static void respond(HttpExchange exchange, int code, String body, int calls) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        var headers = exchange.getResponseHeaders();
        headers.set("Content-Type", body.startsWith("<!") ? "text/html; charset=utf-8" : "application/json");
        headers.set("Cache-Control", "no-store");
        headers.set("X-Test-Generator", Integer.toString(calls));
        exchange.sendResponseHeaders(code, bytes.length == 0 ? -1 : bytes.length);
        if (bytes.length > 0) exchange.getResponseBody().write(bytes);
    }

    private static void handle(HttpExchange exchange, String origin, String page, Guards guards) throws IOException {
        String path = exchange.getRequestURI().toString();
        if (exchange.getRequestMethod().equals("GET")) {
            boolean home = path.equals("/");
            respond(exchange, home ? 200 : 404, home ? page : "", 0);
        } else if (!exchange.getRequestMethod().equals("POST") || !path.equals("/chat") || guards == null
                || !origin.equals(exchange.getRequestHeaders().getFirst("Origin"))) {
            respond(exchange, 403, "", 0);
        } else {
            int[] calls = {0};
            try {
                byte[] bytes = exchange.getRequestBody().readNBytes(65537);
                if (bytes.length > 65536) throw new IllegalArgumentException();
                var response = guards.chat(Json.parse(new String(bytes, StandardCharsets.UTF_8)), payload -> {
                    calls[0]++;
                    return generate(payload);
                });
                respond(exchange, 200, Json.stringify(response), calls[0]);
            } catch (IllegalArgumentException | IllegalStateException invalid) {
                respond(exchange, 422, "{}", calls[0]);
            }
        }
    }

    public static void main(String[] args) throws IOException {
        start(args, HttpServer.create());
    }

    static void start(String[] args, HttpServer server) throws IOException {
        if (args.length != 1 || !Set.of("mac", "preset").contains(args[0])) throw new IllegalArgumentException();
        var rules = (Map<?, ?>) Json.parse(Files.readString(Path.of("fixtures", "rules.json")));
        String script = Files.readString(Path.of("fixtures", args[0] + ".js"))
                .replace("__GEE_RULES__", Json.stringify(rules)).replace("__CLASSIC_GAME__", "{}");
        String page = PAGE + script + "</script>";
        Guards guards = args[0].equals("mac") ? new Guards(rules) : null;
        server.bind(new InetSocketAddress("127.0.0.1", 0), 0);
        String origin = "http://127.0.0.1:" + server.getAddress().getPort();
        server.createContext("/", exchange -> {
            try (exchange) {
                handle(exchange, origin, page, guards);
            } catch (IOException closed) {
                // Clearing a chat may abort a late reply.
            }
        });
        server.start();
        System.out.println(origin);
        System.out.flush();
    }
}
