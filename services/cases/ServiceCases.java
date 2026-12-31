import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;

/** Each case runs with fresh in-memory clients. Assertions cannot be disabled. */
class ServiceCases {
    private static final Map<String, Runnable> TESTS = new LinkedHashMap<>();

    static void test(String name, Runnable action) {
        if (TESTS.putIfAbsent(name, action) != null) throw new AssertionError("Duplicate case " + name);
    }
    static void check(boolean condition) {
        if (!condition) throw new AssertionError("Unexpected service result");
    }
    static void equal(Object actual, Object expected) {
        if (!Objects.equals(actual, expected)) throw new AssertionError("Service result differs");
    }
    static void rejects(Class<? extends RuntimeException> expected, Runnable action) {
        try { action.run(); }
        catch (RuntimeException error) {
            if (expected.isInstance(error)) return;
            throw error;
        }
        throw new AssertionError("Expected " + expected.getSimpleName());
    }
    static void denied(Runnable action) { rejects(SecurityException.class, action); }
    static void invalid(Runnable action) { rejects(IllegalArgumentException.class, action); }

    public static void main(String[] args) {
        AccessChecks.register();
        ModelChecks.register();
        SourceChecks.register();
        ProcessingChecks.register();
        equal(TESTS.size(), 36);
        if (args.length == 1 && args[0].equals("manifest")) {
            TESTS.keySet().forEach(System.out::println);
            return;
        }
        check(args.length == 1 && args[0].equals("public"));
        Exercises.register();
        equal(TESTS.size(), 41);
        int failures = 0;
        for (var test : TESTS.entrySet()) {
            try {
                test.getValue().run();
                System.out.println("PASS " + test.getKey());
            } catch (RuntimeException | AssertionError error) {
                failures++;
                System.err.println("FAIL " + test.getKey());
                error.printStackTrace();
            }
        }
        if (failures != 0) throw new AssertionError(failures + " service cases failed");
        System.out.println("36 service contracts and 5 operator exercises passed");
    }
}
