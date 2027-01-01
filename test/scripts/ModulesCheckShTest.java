import java.nio.file.Files;
import java.nio.file.Path;

/** Verify sibling discovery without running a build in someone else's checkout. */
public final class ModulesCheckShTest {
    public static void main(String[] args) throws Exception {
        Path root = Files.createTempDirectory("missing siblings ");
        Path project = Files.createDirectory(root.resolve("testing"));
        Path modules = Files.createDirectory(project.resolve("modules"));
        Path script = Files.copy(Path.of("modules/check.sh"), modules.resolve("check.sh"));
        try {
            var command = new ProcessBuilder("bash", script.toString()).redirectErrorStream(true);
            var missing = command.start();
            String line = missing.inputReader().readLine();
            if (missing.waitFor() != 1 || line == null || !line.contains("Missing GeeLargeLanguageModelPrompts")) {
                throw new AssertionError(line);
            }
            if (command.command("bash", script.toString(), "extra").start().waitFor() != 2) {
                throw new AssertionError("Unexpected argument accepted");
            }
        } finally {
            Files.delete(script);
            Files.delete(modules);
            Files.delete(project);
            Files.delete(root);
        }
    }
}
