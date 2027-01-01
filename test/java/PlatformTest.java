import java.util.List;
import java.util.Map;

/** Additional offline platform checks. Run from the repository root with JDK 21. */
class PlatformTest {
    interface Action {
        void run() throws Exception;
    }

    static void check(boolean ok) {
        if (!ok) throw new AssertionError("Unexpected platform result");
    }

    static void rejects(Class<? extends Throwable> type, Action action) throws Exception {
        try {
            action.run();
        } catch (Exception | AssertionError failure) {
            if (type.isInstance(failure)) return;
            throw failure;
        }
        throw new AssertionError("Expected " + type.getSimpleName());
    }

    static void invalid(Action action) throws Exception {
        rejects(IllegalArgumentException.class, action);
    }

    private static void json() throws Exception {
        String text = "\"\\\t\n\r\b\f/💡";
        check(Json.parse(Json.stringify(text)).equals(text));
        check(Json.parse("\"\\\"\\\\\\t\\n\\r\\b\\f\\/\\ud83d\\udca1\"").equals(text));
        check(Json.parse(" {} ").equals(Map.of()));
        check(Json.parse("[-2147483649,2147483648]").equals(List.of(-2147483649L, 2147483648L)));
        for (String input : List.of("{\"x\" 1}", "[".repeat(65) + "0" + "]".repeat(65),
                "1".repeat(101), "9223372036854775808", "1e999", "\"", "\"\n\"", "\"\\",
                "\"\\x\"", "\"\\u0\"", "\"\\uXX00\"", "\"\\ud800\"", "\"\\udfff\"")) {
            invalid(() -> Json.parse(input));
        }
        invalid(() -> Json.stringify(new Object()));
        invalid(() -> Json.stringify(Map.of(1, true)));
        invalid(() -> Json.stringify(Double.NaN));
    }

    private static void monitoring() throws Exception {
        var shapes = Map.of("percent", Map.of("type", "double", "max", 100),
                "unknown", Map.of("type", "unsupported"));
        var validator = new Monitoring(Map.of("root", "percent", "shapes", shapes));
        validator.validate("percent", 100);
        invalid(() -> validator.validate("percent", 100.01));
        invalid(() -> validator.validate("percent", Double.NaN));
        rejects(AssertionError.class, () -> validator.validate("unknown", 1));
    }

    public static void main(String[] args) throws Exception {
        check(new JavaCoverage.Counts(1, 0, 9, 1).passes());
        check(!new JavaCoverage.Counts(9999, 1, 10, 0).passes());
        check(!new JavaCoverage.Counts(10, 0, 8999, 1001).passes());
        check(!new JavaCoverage.Counts(0, 0, 0, 0).passes());
        check(!new JavaCoverage.Counts(10, 0, 10, 0)
                .plus(new JavaCoverage.Counts(0, 1, 10, 0)).passes());
        check(!JavaCoverage.testSource("src/main/java/org/example/TestRunner.java"));
        check(JavaCoverage.testSource("src/test/java/org/example/UnitTest.java"));
        check(!JavaCoverage.testSource("tests/Gateway.java"));
        check(JavaCoverage.testSource("tests/TestGateway.java"));
        json();
        monitoring();
        TemplatesTest.run();
        TelemetryTest.run();
        GatewayTest.run();
        AdapterTest.run();
        LauncherTest.run();
        System.out.println("PASS offline platform boundaries");
    }
}
