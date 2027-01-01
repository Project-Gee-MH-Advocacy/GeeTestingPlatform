import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Exercise both launcher modes against temporary sources and a synthetic checkout only. */
final class LauncherTest extends PlatformTest {
    private static final String[] NO_ARGS = {};

    private static void compileAndLaunch(Path here, Path checkout) throws Exception {
        invalid(() -> Run.launch(new String[]{"extra"}, 21, here, null));
        invalid(() -> Run.launch(NO_ARGS, 17, here, null));
        Files.createDirectories(here.resolve("doubles"));
        Files.createDirectories(here.resolve("cases"));
        Files.writeString(here.resolve("offline.policy"), "grant {};");
        Files.writeString(Files.createDirectories(here.resolveSibling("tests")).resolve("Json.java"), "");
        var source = here.resolve("cases/ServiceCases.java");
        Files.writeString(source, "class ServiceCases {");
        var errors = new ByteArrayOutputStream();
        var stderr = System.err;
        try {
            System.setErr(new PrintStream(errors));
            rejects(IllegalStateException.class, () -> Run.launch(NO_ARGS, 21, here, null));
        } finally {
            System.setErr(stderr);
        }
        check(errors.toString().contains("ServiceCases.java"));
        String root = checkout.toString();
        String program = """
                class ServiceCases {
                    public static void main(String[] args) {
                        if (!args[0].equals("manifest")) System.exit(1);
                        for (int i = 0; i < 36; i++) System.out.println("synthetic-" + i);
                    }
                }
                """;
        Files.writeString(source, program);
        invalid(() -> Run.launch(NO_ARGS, 21, here, " "));
        rejects(AssertionError.class, () -> Run.launch(NO_ARGS, 21, here, null));
        Run.launch(NO_ARGS, 21, here, root);
        Files.writeString(source, program.replace("36", "35"));
        rejects(AssertionError.class, () -> Run.launch(NO_ARGS, 21, here, root));
        Files.writeString(source, program.replace("manifest", "public"));
        rejects(AssertionError.class, () -> Run.launch(NO_ARGS, 21, here, root));
    }

    private static void checkout(Path root, Path tmp) throws Exception {
        var script = Files.createDirectories(root.resolve("outputs/tests")).resolve("services.sh");
        var ids = Set.of("one");
        invalid(() -> Run.privateCases(root, ids, tmp));
        var external = Files.writeString(tmp.resolve("outside"), "exit 1");
        Files.createSymbolicLink(script, external);
        invalid(() -> Run.privateCases(root, ids, tmp));
        Files.delete(script);
        Files.writeString(script, "exit 1");
        invalid(() -> Run.privateCases(root, ids, tmp));
        Files.createDirectories(root.resolve("outputs/AWS/dev"));
        invalid(() -> Run.privateCases(root, ids, tmp));
        Files.createDirectories(root.resolve("outputs/AWS/prod"));

        for (String body : List.of("echo 'PASS one'\nexit 1", "echo 'PASS one'\necho 'PASS one'",
                "echo 'PASS one'\necho 'FAIL two'", "echo 'PASS one'\necho 'SKIP two'",
                "echo 'PASS one'\necho 'PASS unknown'", "echo 'no results'")) {
            Files.writeString(script, body);
            rejects(AssertionError.class, () -> Run.privateCases(root, new HashSet<>(ids), tmp));
        }
        Files.writeString(script, """
            [[ "$1" == all && "$HOME" == "$TMPDIR" && "$AWS_EC2_METADATA_DISABLED" == true ]] || exit 1
            [[ "$AWS_CONFIG_FILE" == /dev/null && "$AWS_SHARED_CREDENTIALS_FILE" == /dev/null ]] || exit 1
            for ((i=0;i<36;i++)); do echo "PASS synthetic-$i"; done
            """);
    }

    static void run() throws Exception {
        Path tmp = Files.createTempDirectory("gee-runner-").toRealPath();
        var output = new ByteArrayOutputStream();
        var stdout = System.out;
        try {
            System.setOut(new PrintStream(output));
            var root = Files.createDirectory(tmp.resolve("checkout"));
            checkout(root, tmp);
            compileAndLaunch(tmp.resolve("services"), root);
            check(output.toString().lines().filter("36 private service contracts passed"::equals).count() == 1);
        } finally {
            System.setOut(stdout);
            try (var paths = Files.walk(tmp)) {
                for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) Files.delete(path);
            }
        }
    }
}
