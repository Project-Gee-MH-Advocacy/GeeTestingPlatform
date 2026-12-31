import java.util.*;

final class AccessChecks extends ServiceCases {
    private static String start(Access a) { return a.begin("alex", "example", Access.FRIEND).handle(); }
    private static String login(Access a) { return a.answer(start(a), "123456").session(); }
    private static final String ORIGIN = "https://site.example.invalid";

    static void register() {
        test("test_member_auth.mfa_replay_logout", () -> {
            var a = new Access();
            var handle = start(a);
            String session = a.answer(handle, "123456").session();
            denied(() -> a.answer(handle, "123456"));
            equal(a.check(session, true), Access.FRIEND);
            a.logout(session);
            denied(() -> a.check(session, false));
        });
        test("test_member_auth.setup", () -> {
            var a = new Access();
            a.challenge = "NEW_PASSWORD_REQUIRED";
            denied(() -> a.answer(start(a), "short"));
            var step = a.answer(start(a), "Synthetic passphrase 123!");
            equal(step.setupKey(), "sample");
            check(a.answer(step.handle(), "123456").session() != null);
        });
        test("test_member_auth.denials", () -> {
            var a = new Access();
            for (var grant : List.of(new Access.Grant(false, true, Access.FRIEND, 1),
                    new Access.Grant(true, false, Access.FRIEND, 1), new Access.Grant(true, true, "admin", 1))) {
                a.grant = grant;
                denied(() -> login(a));
            }
            a.grant = null;
            denied(() -> login(a));
            a.challenge = "SUCCESS";
            denied(() -> start(a));
        });
        test("test_member_auth.revocation", () -> {
            var a = new Access();
            var old = login(a);
            a.grant = new Access.Grant(true, true, Access.FRIEND, 2);
            denied(() -> a.check(old, false));
            var token = login(a);
            a.enabled = false;
            denied(() -> a.check(token, false));
        });
        test("test_member_auth.expiry", () -> {
            var a = new Access();
            var handle = start(a);
            a.now += 181;
            denied(() -> a.answer(handle, "123456"));
            var idle = login(a);
            a.now += 901;
            denied(() -> a.check(idle, false));
            var old = login(a);
            for (int i = 1; i < 36; i++) {
                a.now += 800;
                equal(a.check(old, true), Access.FRIEND);
            }
            a.now += 801;
            denied(() -> a.check(old, false));
        });
        test("test_member_auth.http_roles", () -> {
            var a = new Access();
            for (var role : Access.ROLES) {
                a.grant = new Access.Grant(true, true, role, 1);
                var credentials = new HashMap<>(Map.of("username", "alex", "password", "example"));
                boolean admin = role.equals("admin");
                if (!admin) credentials.put("role", role);
                var step = a.request(admin ? "/admin" : "/sign-in", credentials, "", ORIGIN);
                equal(step.status(), 200);
                check(!step.body().contains("handle"));
                var result = a.request("/challenge", Map.of("value", "123456"), step.cookies().getFirst(), ORIGIN);
                equal(result.status(), 200);
                check(!result.body().contains("synthetic"));
                String cookie = result.cookies().get(1);
                check(cookie.contains("HttpOnly; Secure; SameSite=Strict"));
                String pair = cookie.split(";")[0];
                equal(a.request("/session", Map.of(), pair, ORIGIN).body(), role);
                equal(a.request("/logout", Map.of(), pair, ORIGIN).status(), 200);
                equal(a.request("/session", Map.of(), pair, ORIGIN).status(), 403);
            }
        });
        test("test_member_auth.cross_origin_and_role", () -> {
            var a = new Access();
            for (var path : List.of("/admin", "/sign-in"))
                equal(a.request(path, Map.of("username", "alex", "password", "example", "role", "admin"), "", ORIGIN).status(), 403);
            for (var origin : List.of("null", "https://example.invalid", "http://site.example.invalid"))
                equal(a.request("/admin", Map.of("username", "alex", "password", "example"), "", origin).status(), 403);
            equal(a.starts, 0);
        });
        test("test_member_auth.rate_limit", () -> {
            var a = new Access();
            for (int i = 0; i < 12; i++) equal(a.request("/sign-in", Map.of(), "", ORIGIN).status(), 403);
            equal(a.request("/sign-in", Map.of(), "", ORIGIN).status(), 429);
            a.now += 61;
            equal(a.request("/sign-in", Map.of(), "", ORIGIN).status(), 403);
        });
        String mailbox = "mailbox@example.invalid", alias = "member@example.invalid";
        String password = "Aa1!" + "fixture_".repeat(4);
        var tags = Set.of("SoleDevMailbox");
        var page = List.of(new Access.Mailbox(mailbox, true, tags));
        test("dev_mail.routing", () -> {
            var a = new Access();
            equal(a.send(alias, password, List.of(page)), "test");
            equal(a.outbox, List.of(new Access.Message(mailbox, List.of(mailbox), password)));
        });
        test("dev_mail.block", () -> {
            var a = new Access();
            for (var bad : List.of("member@elsewhere.example", "admin@example.invalid", "a@example.invalid\nb@example.invalid"))
                invalid(() -> a.send(bad, password, List.of(page)));
            for (var rejected : List.of(new Access.Mailbox(mailbox, false, tags), new Access.Mailbox(mailbox, true, Set.of())))
                invalid(() -> a.send(alias, password, List.of(List.of(rejected))));
            invalid(() -> a.send(alias, password, List.of(page, page)));
            check(a.outbox.isEmpty());
        });
    }
}
