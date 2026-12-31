import java.util.*;

/** Fictional identity, challenge, session table, API gateway and mail outbox. */
final class Access {
    static final String FRIEND = "Friend or Family Member";
    static final String PROVIDER = "Medical Treatment Provider";
    static final String COUNSEL = "Retained Legal Counsel";
    static final List<String> ROLES = List.of("admin", FRIEND, PROVIDER, COUNSEL);
    static final String HOST = "site.example.invalid";
    record Grant(boolean active, boolean verified, String role, int version) {}
    record Step(String kind, String role, long expiry) {}
    record Reply(String handle, String setupKey, String session) {}
    record Session(String role, int version, long start, long last) {}
    record Response(int status, String body, List<String> cookies) {}
    record Mailbox(String email, boolean verified, Set<String> tags) {}
    record Message(String sender, List<String> recipients, String text) {}

    private final Map<String, Step> challenges = new HashMap<>();
    private final Map<String, Session> sessions = new HashMap<>();
    private final Map<Long, Integer> attempts = new HashMap<>();
    final List<Message> outbox = new ArrayList<>();
    Grant grant = new Grant(true, true, FRIEND, 1);
    boolean enabled = true, confirmed = true, mfaSuccess = true;
    String challenge = "SOFTWARE_TOKEN_MFA";
    long now = 1000;
    int starts, id;

    private static void require(boolean ok) { if (!ok) throw new SecurityException(); }
    private int version(String role) {
        require(enabled && confirmed && grant != null && grant.active && grant.verified && grant.role.equals(role));
        return grant.version;
    }
    private Reply challenge(String step, String role) {
        require(Set.of("NEW_PASSWORD_REQUIRED", "MFA_SETUP", "SOFTWARE_TOKEN_MFA").contains(step));
        String handle = "fixture-" + id++;
        challenges.put(handle, new Step(step, role, now + 180));
        return new Reply(handle, step.equals("MFA_SETUP") ? "sample" : null, null);
    }
    Reply begin(String name, String password, String role) {
        require(role != null && ROLES.contains(role) && !name.isEmpty() && !password.isEmpty());
        starts++;
        return challenge(challenge, role);
    }
    Reply answer(String handle, String value) {
        var step = challenges.remove(handle);
        require(step != null && now < step.expiry && value != null);
        if (step.kind.equals("NEW_PASSWORD_REQUIRED")) {
            require(value.length() >= 15);
            return challenge("MFA_SETUP", step.role);
        }
        require(value.matches("[0-9]{6}") && mfaSuccess);
        String token = "session-" + id++;
        sessions.put(token, new Session(step.role, version(step.role), now, now));
        return new Reply(null, null, token);
    }
    String check(String token, boolean touch) {
        var s = sessions.get(token);
        require(s != null && now - s.start < 28800 && now - s.last < 900 && version(s.role) == s.version);
        if (touch) sessions.put(token, new Session(s.role, s.version, s.start, now));
        return s.role;
    }
    void logout(String token) { sessions.remove(token); }

    Response request(String route, Map<String, String> args, String cookie, String origin) {
        try {
            require(origin.equals("https://" + HOST));
            if (route.equals("/session")) return new Response(200, check(cookie.substring(7), false), List.of());
            if (route.equals("/logout")) {
                logout(cookie.substring(7));
                return new Response(200, "", List.of());
            }
            if (attempts.merge(now / 60, 1, Integer::sum) > 12) return new Response(429, "", List.of());
            if (route.equals("/challenge")) {
                String session = answer(cookie.substring(5), args.get("value")).session;
                return new Response(200, "ok", List.of("step=", "member=" + session + "; HttpOnly; Secure; SameSite=Strict"));
            }
            var fields = new HashMap<>(args);
            boolean admin = route.equals("/admin");
            String role = admin ? "admin" : fields.remove("role");
            require((admin || route.equals("/sign-in")) && admin == "admin".equals(role)
                    && fields.keySet().equals(Set.of("username", "password")));
            var step = begin(fields.get("username"), fields.get("password"), role);
            return new Response(200, "challenge", List.of("step=" + step.handle));
        } catch (SecurityException | IndexOutOfBoundsException denied) {
            return new Response(403, "", List.of());
        }
    }

    String send(String alias, String password, List<List<Mailbox>> pages) {
        if (!alias.matches("[a-z0-9_.+\\-]+@example[.]invalid") || alias.startsWith("admin@")
                || !password.matches("Aa1![A-Za-z0-9_-]{32}")) throw new IllegalArgumentException();
        var targets = pages.stream().flatMap(List::stream).filter(m -> m.tags.contains("SoleDevMailbox")).toList();
        if (targets.size() != 1 || !targets.getFirst().verified) throw new IllegalArgumentException();
        var address = targets.getFirst().email;
        outbox.add(new Message(address, List.of(address), password));
        return "test";
    }
}
