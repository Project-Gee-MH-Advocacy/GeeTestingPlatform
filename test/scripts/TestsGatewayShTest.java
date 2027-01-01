import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/** Run from the repository root with JDK 21. */
public final class TestsGatewayShTest {
    public static void main(String[] args) throws Exception {
        Path tmp = Files.createTempDirectory("script test ");
        try {
            check(tmp, 2, "", "unit", "invalid");
            check(tmp, 0, "gateway tests and synthetic guard checks passed", "unit");
        } finally {
            Files.deleteIfExists(tmp.resolve("output"));
            Files.delete(tmp);
        }
    }

    private static void check(Path tmp, int status, String expected, String... args) throws Exception {
        var command = new ArrayList<>(List.of("bash", "tests/gateway.sh"));
        command.addAll(List.of(args));
        var process = new ProcessBuilder(command).redirectErrorStream(true);
        process.environment().put("TMPDIR", tmp.toString());
        Path log = tmp.resolve("output");
        int actual = process.redirectOutput(log.toFile()).start().waitFor();
        String output = Files.readString(log);
        if (actual != status || !output.contains(expected)) {
            throw new AssertionError("Expected exit " + status + " and " + expected + ", got " + actual + "\n" + output);
        }
    }
}
