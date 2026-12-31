import java.net.URI;
import java.util.*;
import java.util.function.Function;
import java.util.regex.Pattern;

/** In-memory anonymous activity model. Only fictional events and numeric reports. */
final class Activity {
    static final List<String> SITES = List.of("first.invalid", "second.invalid");
    private static final Set<String> ROUTES = Set.of("guide", "story", "sources", "about", "privacy");
    private static final Map<String,String> ERRORS = Map.of("script", "ScriptErrors", "resource", "AssetErrors", "promise", "PromiseErrors");
    private static final Map<String,Integer> ORIGINS = Map.of("none", 1, "same-origin", 2, "same-site", 3, "cross-site", 4);
    private static final List<String> TOOLS = List.of("headlesschrome", "googlebot", "discordbot", "uptimerobot", "curl/");
    private static final List<String> METRICS = List.of("status", "latency", "bytes", "backendMs", "backendStatus");
    private static final List<String> TIMINGS = List.of("First", "DOM", "Load", "Paint");
    private static final Pattern LOAD = Pattern.compile("v([nrb])([01x]{4})([cw]?)");
    private static final int[] CAPS = {5, 5, 1, 3, 1, 1, 1};

    private static URI https(Object input) {
        if (!(input instanceof String text)) return null;
        try {
            URI uri = URI.create(text);
            return "https".equalsIgnoreCase(uri.getScheme()) && uri.getRawAuthority() != null ? uri : null;
        } catch (IllegalArgumentException invalid) {
            return null;
        }
    }

    static int source(String referrer, String site) {
        URI uri = https(referrer);
        if (uri == null || !site.equals(uri.getRawAuthority())) return 0;
        return switch (uri.getRawPath().replaceFirst("/+$", "")) {
            case "/landing" -> 1;
            case "/get-help" -> 2;
            default -> 0;
        };
    }

    private static boolean declined(Map<String,?> headers) {
        return "1".equals(headers.get("dnt")) || "1".equals(headers.get("sec-gpc"));
    }

    static List<Integer> traffic(Map<String,?> headers, String site) {
        if (declined(headers) || !(headers.get("user-agent") instanceof String agent)) return null;
        int kind = headers.get("sec-fetch-site") instanceof String origin ? ORIGINS.getOrDefault(origin, 0) : 0;
        String other = SITES.get(0).equals(site) ? SITES.get(1) : SITES.get(0);
        URI uri = https(headers.get("referer"));
        if (uri != null && Set.of(other, "www." + other).contains(uri.getRawAuthority())) kind = 5;
        String lower = agent.toLowerCase(Locale.ROOT);
        int tool = 0;
        for (int i = 0; i < TOOLS.size(); i++) {
            if (lower.contains(TOOLS.get(i))) { tool = i+1; break; }
        }
        return List.of(kind, tool, "?1".equals(headers.get("sec-fetch-user")) ? 1 : 0,
            "navigate".equals(headers.get("sec-fetch-mode")) ? 3 : 0,
            "document".equals(headers.get("sec-fetch-dest")) ? 1 : 0,
            "HTTP/2".equals(headers.get("protocol")) ? 1 : 0, "GET".equals(headers.get("method")) ? 1 : 0);
    }

    record Observations(List<List<?>> rows, List<List<?>> hints) {}

    private static boolean validHints(List<?> hints) {
        if (hints.size() != CAPS.length) return false;
        boolean supplied = false;
        for (int i = 0; i < CAPS.length; i++) {
            if (!(hints.get(i) instanceof Integer n) || n < 0 || n > CAPS[i]) return false;
            supplied |= n != 0;
        }
        return supplied;
    }

    static Observations splitHints(List<? extends List<?>> rows) {
        var stripped = new ArrayList<List<?>>();
        var hints = new ArrayList<List<?>>();
        for (List<?> row : rows) {
            if (row.size() != 9 && row.size() != 10) throw new IllegalArgumentException("Unexpected record width");
            if (row.size() == 10) {
                if (!(row.get(9) instanceof List<?> fields) || !validHints(fields)) {
                    throw new IllegalArgumentException("Invalid traffic category");
                }
                hints.add(List.copyOf(fields));
            } else hints.add(null);
            stripped.add(new ArrayList<>(row.subList(0, 9)));
        }
        return new Observations(stripped, hints);
    }

    record Response(int status, Map<String,Integer> counts) {}
    enum Flag { COOKIES, QUERY, ENCODED, RESTORE }

    static Response health(String site, Map<String,?> headers, Object body, Flag... flags) {
        Set<Flag> options = Set.of(flags);
        if (options.contains(Flag.COOKIES) || options.contains(Flag.QUERY) || options.contains(Flag.ENCODED)
                || headers.containsKey("cookie") || !("https://" + site).equals(headers.get("origin"))
                || !"text/plain".equals(headers.get("content-type")) || !"1".equals(headers.get("x-gee-health"))
                || !"same-origin".equals(headers.get("sec-fetch-site")) || declined(headers)) {
            return new Response(403, Map.of());
        }
        if (options.contains(Flag.RESTORE)) {
            if (body == null) return new Response(200, Map.of("restores", 1));
            if (body instanceof String route && ROUTES.contains(route)) {
                return new Response(200, Map.of(route, 1, "restores", 1));
            }
            return new Response(400, Map.of());
        }
        if (!(body instanceof String text)) return new Response(400, Map.of());
        if (ERRORS.containsKey(text)) return new Response(204, Map.of(ERRORS.get(text), 1));
        var match = LOAD.matcher(text);
        if (!match.matches()) return new Response(400, Map.of());
        var counts = new LinkedHashMap<String,Integer>();
        counts.put("BrowserLoads", 1);
        if (match.group(1).equals("r")) counts.put("Reloads", 1);
        if (match.group(1).equals("b")) counts.put("HistoryNavigations", 1);
        if (match.group(3).equals("c")) counts.put("Compact", 1);
        if (match.group(3).equals("w")) counts.put("Wide", 1);
        for (int i = 0; i < TIMINGS.size(); i++) {
            char flag = match.group(2).charAt(i);
            if (flag != 'x') counts.put("Slow" + TIMINGS.get(i), flag == '1' ? 100 : 0);
        }
        return new Response(204, counts);
    }

    private static boolean integer(Object value) {
        return value instanceof Integer n && n >= 0 || value instanceof Long l && l >= 0;
    }

    private static boolean category(Object value) {
        return value instanceof Integer n && n >= 0 && n <= 2;
    }

    static Map<String,Object> guestRows(List<? extends Map<String,?>> events, List<? extends Map<String,?>> records) {
        var lookup = new HashMap<Object,Map<String,?>>();
        for (var record : records) if (record.get("id") != null) lookup.put(record.get("id"), record);
        var rows = new ArrayList<List<?>>();
        boolean incomplete = false;
        for (var event : events) {
            if (!category(event.get("site")) || !category(event.get("page")) || !integer(event.get("timestamp"))) {
                incomplete = true;
                continue;
            }
            var record = lookup.get(event.get("request"));
            var row = new ArrayList<Object>(List.of(event.get("timestamp"), event.get("site"), event.get("page"), 1));
            if (record == null || !METRICS.stream().allMatch(k -> integer(record.get(k)))) {
                row.addAll(Collections.nCopies(5, null));
                incomplete = true;
            } else {
                for (String key : METRICS) row.add(record.get(key));
            }
            rows.add(row);
        }
        return Map.of("incomplete", incomplete, "rows", rows);
    }

    static List<Integer> history(List<Map<String,Integer>> records, int day, String field, int threshold) {
        var totals = new ArrayList<Integer>();
        for (int span : List.of(1, 7, 30)) {
            int sum = 0;
            for (var row : records) {
                long age = (long) day - row.get("day");
                if (age >= 0 && age < span) sum = Math.addExact(sum, row.getOrDefault(field, 0));
            }
            totals.add(sum >= threshold ? sum : null);
        }
        return totals;
    }

    record Page(List<? extends Map<String,?>> events, String next) {}

    private static boolean finite(Object value) {
        return value instanceof Number n && Double.isFinite(n.doubleValue()) && n.doubleValue() >= 0;
    }

    /** Return a status code (0 complete, 1 partial, 2 unavailable) and numeric rows. */
    static List<?> pages(Function<String, Page> read, long now) {
        var rows = new ArrayList<List<?>>();
        var seen = new HashSet<String>();
        String token = null;
        boolean partial = false;
        while (true) {
            Page page;
            try { page = read.apply(token); }
            catch (RuntimeException unavailable) { return List.of(2, List.of()); }
            for (var event : page.events()) {
                var values = new ArrayList<>();
                values.add(event.get("timestamp"));
                for (String key : METRICS) values.add(event.get(key));
                if (!values.stream().allMatch(Activity::finite)) { partial = true; continue; }
                double status = ((Number)values.get(1)).doubleValue();
                double stamp = ((Number)values.get(0)).doubleValue();
                if (status < 100 || status > 599 || stamp < now-3_600_000L || stamp >= now) {
                    partial = true;
                    continue;
                }
                rows.add(values);
            }
            token = page.next();
            if (token == null || token.isEmpty()) return List.of(partial ? 1 : 0, rows);
            if (seen.size() >= 32 || !seen.add(token)) return List.of(1, rows);
        }
    }

    static Map<String,Object> exampleReport() {
        String marker = "fictional-marker";
        var visits = List.of(Map.of("day", 30, "loads", 4), Map.of("day", 26, "loads", 8),
            Map.of("day", 8, "loads", 36), Map.of("day", -1, "loads", 999));
        var hints = List.of(
            traffic(Map.of("user-agent", "HeadlessChrome " + marker, "sec-fetch-site", "same-origin"), SITES.get(0)),
            traffic(Map.of("user-agent", marker, "sec-fetch-site", "cross-site"), SITES.get(0)));
        var events = List.of(
            Map.of("timestamp", 10, "site", 1, "page", 1, "request", marker, "nickname", marker),
            Map.of("timestamp", 12, "site", 2, "page", 0, "request", "missing", "nickname", marker));
        var record = Map.of("id", marker, "status", 303, "latency", 17, "bytes", 0, "backendMs", 10, "backendStatus", 200);
        var report = new LinkedHashMap<String,Object>();
        report.put("loads", history(visits, 30, "loads", 1));
        report.put("paint", history(visits, 30, "paint", 1));
        report.put("hints", hints);
        report.putAll(guestRows(events, List.of(record)));
        return report;
    }
}
