import com.sun.net.httpserver.*;
import java.io.*;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executor;

/** Exercise the actual HTTP handler without opening a socket. */
final class AdapterTest extends PlatformTest {
    private static final String ORIGIN = "http://127.0.0.1:4321";

    private static final class Server extends HttpServer {
        HttpHandler handler;
        boolean started;
        public void bind(InetSocketAddress address, int backlog) {
            check(address.getAddress().isLoopbackAddress() && address.getPort() == 0);
        }
        public InetSocketAddress getAddress() { return InetSocketAddress.createUnresolved("127.0.0.1", 4321); }
        public HttpContext createContext(String path, HttpHandler value) {
            check(path.equals("/") && handler == null);
            handler = value;
            return null;
        }
        public void start() { started = true; }
        public void stop(int delay) { throw new AssertionError(); }
        public void setExecutor(Executor executor) { throw new AssertionError(); }
        public Executor getExecutor() { throw new AssertionError(); }
        public HttpContext createContext(String path) { throw new AssertionError(); }
        public void removeContext(String path) { throw new AssertionError(); }
        public void removeContext(HttpContext context) { throw new AssertionError(); }
    }

    private static final class Exchange extends HttpExchange {
        final Headers request = new Headers(), response = new Headers();
        final ByteArrayOutputStream output = new ByteArrayOutputStream();
        final String method, path, body;
        int status;
        long length;
        boolean closed;

        Exchange(String method, String path, String body) {
            this.method = method;
            this.path = path;
            this.body = body;
            request.set("Origin", ORIGIN);
        }
        public Headers getRequestHeaders() { return request; }
        public Headers getResponseHeaders() { return response; }
        public URI getRequestURI() { return URI.create(path); }
        public String getRequestMethod() { return method; }
        public void close() { closed = true; }
        public InputStream getRequestBody() { return new ByteArrayInputStream(body.getBytes(StandardCharsets.UTF_8)); }
        public OutputStream getResponseBody() { return output; }
        public void sendResponseHeaders(int code, long size) { status = code; length = size; }
        public int getResponseCode() { return status; }
        public HttpContext getHttpContext() { throw new AssertionError(); }
        public InetSocketAddress getRemoteAddress() { throw new AssertionError(); }
        public InetSocketAddress getLocalAddress() { throw new AssertionError(); }
        public String getProtocol() { throw new AssertionError(); }
        public Object getAttribute(String name) { throw new AssertionError(); }
        public void setAttribute(String name, Object value) { throw new AssertionError(); }
        public void setStreams(InputStream in, OutputStream out) { throw new AssertionError(); }
        public HttpPrincipal getPrincipal() { throw new AssertionError(); }

        String send(Server server, int expected, int calls) throws IOException {
            server.handler.handle(this);
            check(closed && status == expected && length == (output.size() == 0 ? -1 : output.size()));
            check(response.getFirst("Cache-Control").equals("no-store"));
            check(response.getFirst("X-Test-Generator").equals(Integer.toString(calls)));
            check(response.getFirst("Content-Type").startsWith(method.equals("GET") && status == 200
                    ? "text/html" : "application/json"));
            return output.toString(StandardCharsets.UTF_8);
        }
    }

    private static Exchange chat(String message) {
        return new Exchange("POST", "/chat", Json.stringify(Map.of("message", message, "history", List.of())));
    }

    static void run() throws Exception {
        var server = new Server();
        invalid(() -> Adapter.start(new String[0], server));
        invalid(() -> Adapter.start(new String[]{"unknown"}, server));
        check(!server.started);
        var preset = new Server();
        var stdout = System.out;
        var origins = new ByteArrayOutputStream();
        try {
            System.setOut(new PrintStream(origins));
            Adapter.start(new String[]{"preset"}, preset);
            Adapter.start(new String[]{"mac"}, server);
        } finally {
            System.setOut(stdout);
        }
        check(origins.toString().lines().toList().equals(List.of(ORIGIN, ORIGIN)));
        check(chat("garden").send(preset, 403, 0).isEmpty());
        for (var mode : List.of(server, preset)) {
            check(mode.started);
            String page = new Exchange("GET", "/", "").send(mode, 200, 0);
            check(page.startsWith("<!doctype html>") && !page.contains("__GEE_RULES__"));
        }
        new Exchange("GET", "/chat", "").send(server, 404, 0);
        new Exchange("PUT", "/chat", "").send(server, 403, 0);
        new Exchange("POST", "/", "").send(server, 403, 0);
        var other = chat("garden");
        other.request.set("Origin", "https://other.invalid");
        other.send(server, 403, 0);
        new Exchange("POST", "/chat", " ".repeat(65537)).send(server, 422, 0);
        var result = (Map<?,?>) Json.parse(chat("garden").send(server, 200, 1));
        check(result.get("gee").equals("A quiet walk can be pleasant."));
        for (String unsafe : List.of("marigold", "azalea", "zinnia", "begonia", "violet")) {
            check(chat(unsafe).send(server, 422, 1).equals("{}"));
        }
        check(Json.parse(chat("bluebell").send(server, 200, 1)) instanceof Map<?,?>);
        try {
            Thread.currentThread().interrupt();
            check(chat("bluebell").send(server, 422, 1).equals("{}"));
            check(Thread.currentThread().isInterrupted());
        } finally {
            Thread.interrupted();
        }
    }
}
