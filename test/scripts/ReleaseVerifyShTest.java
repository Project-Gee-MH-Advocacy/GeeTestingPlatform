import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.List;

/** The release check must stop before building anything in a dirty or incomplete checkout. */
public final class ReleaseVerifyShTest {
    public static void main(String[] args) throws Exception {
        Path root = Files.createTempDirectory("release fixture ");
        try {
            reject(root, "Missing private release inputs");
            for (var path : List.of("AWS/gee-com/ai/TestAi.java", "tests/services.sh", "AWS/dev/templates.sh",
                    "AWS/dev/bundle.sh", "tests/gee_contract/contract.sh", "tests/source_checks.cjs",
                    "AWS/gee-com/build.sh", "AWS/gee-com/fact-checker-test.cjs", "AWS/dev/receipts.json")) {
                var file = root.resolve("outputs").resolve(path);
                Files.createDirectories(file.getParent());
                Files.createFile(file);
            }
            reject(root, "Local records found");
        } finally {
            try (var files = Files.walk(root)) {
                for (var file : files.sorted(Comparator.reverseOrder()).toList()) Files.delete(file);
            }
        }
    }

    private static void reject(Path root, String reason) throws Exception {
        var builder = new ProcessBuilder("bash", "release/verify.sh").redirectErrorStream(true);
        builder.environment().clear();
        builder.environment().put("GEE_SOURCE_ROOT", root.toString());
        builder.environment().put("PATH", "/usr/bin:/bin");
        var child = builder.start();
        String output = new String(child.getInputStream().readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
        if (child.waitFor() != 1 || !output.contains(reason)) throw new AssertionError(reason + ": " + output);
    }
}
