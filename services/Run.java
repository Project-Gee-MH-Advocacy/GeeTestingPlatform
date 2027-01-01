import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import javax.tools.ToolProvider;

/** JDK 21 source launcher. Keep the checkout and synthetic fixtures in different processes. */
final class Run {
    private static final Path JDK = Path.of(System.getProperty("java.home"));

    public static void main(String[] args) throws Exception {
        Path here = Path.of(System.getProperty("jdk.launcher.sourcefile")).toAbsolutePath().getParent();
        launch(args, Runtime.version().feature(), here, System.getenv("GEE_SOURCE_ROOT"));
    }

    static void launch(String[] args, int feature, Path here, String root) throws Exception {
        if (args.length != 0 || feature != 21) {
            throw new IllegalArgumentException("Run java services/Run.java with JDK 21");
        }
        Path tmp = Files.createTempDirectory("gee-contracts-");
        try {
            compile(here, tmp);
            var vm = new ProcessBuilder(JDK.resolve("bin/java").toString(), "--limit-modules", "java.base",
                    "-Djava.security.manager", "-Djava.security.policy==" + here.resolve("offline.policy").toUri(),
                    "-cp", tmp.toString(), "ServiceCases", root == null ? "public" : "manifest");
            vm.directory(here.toFile());
            vm.environment().clear();
            if (root == null) {
                if (vm.inheritIO().start().waitFor() != 0) throw new AssertionError("Service tests failed");
            } else {
                if (root.isBlank()) throw new IllegalArgumentException("Empty GEE_SOURCE_ROOT");
                var manifest = vm.redirectError(ProcessBuilder.Redirect.INHERIT).start();
                var ids = new HashSet<>(manifest.inputReader().lines().toList());
                if (manifest.waitFor() != 0 || ids.size() != 36) throw new AssertionError("Invalid manifest");
                privateCases(Path.of(root).toRealPath(), ids, tmp);
            }
        } finally {
            try (var files = Files.walk(tmp)) {
                for (Path file : files.sorted(Comparator.reverseOrder()).toList()) Files.delete(file);
            }
        }
    }

    private static void compile(Path here, Path tmp) throws Exception {
        var opts = new ArrayList<>(List.of("--release", "21", "-Xlint:all", "-Werror", "-proc:none",
                "-encoding", "UTF-8", "-classpath", tmp.toString(), "-d", tmp.toString(),
                here.resolve("../tests/Json.java").toString()));
        for (String dir : List.of("cases", "doubles")) {
            try (var files = Files.list(here.resolve(dir))) {
                files.map(Path::toString).filter(p -> p.endsWith(".java")).sorted().forEach(opts::add);
            }
        }
        if (ToolProvider.getSystemJavaCompiler().run(null, null, null, opts.toArray(String[]::new)) != 0)
            throw new IllegalStateException("Service fixture compilation failed");
    }

    static void privateCases(Path root, Set<String> missing, Path tmp) throws Exception {
        Path script = root.resolve("outputs/tests/services.sh");
        if (!Files.isRegularFile(script) || !script.toRealPath().startsWith(root) ||
                !Files.isDirectory(root.resolve("outputs/AWS/dev")) || !Files.isDirectory(root.resolve("outputs/AWS/prod")))
            throw new IllegalArgumentException("GEE_SOURCE_ROOT needs a complete private checkout");
        var process = new ProcessBuilder("bash", script.toString(), "all").directory(root.toFile());
        var env = process.environment();
        env.clear();
        env.putAll(Map.of("JAVA_HOME", JDK.toString(), "PATH", JDK.resolve("bin") + ":/usr/bin:/bin:/usr/sbin:/sbin",
                "AWS_CONFIG_FILE", "/dev/null", "AWS_SHARED_CREDENTIALS_FILE", "/dev/null",
                "AWS_EC2_METADATA_DISABLED", "true", "HOME", tmp.toString(), "TMPDIR", tmp.toString()));
        var child = process.redirectError(ProcessBuilder.Redirect.INHERIT).start();
        boolean valid = true;
        try (var lines = child.inputReader()) {
            for (String line; (line = lines.readLine()) != null;) {
                if (line.startsWith("PASS ")) {
                    if (missing.remove(line.substring(5))) System.out.println(line);
                    else valid = false;
                } else if (line.startsWith("FAIL ") || line.startsWith("SKIP ")) valid = false;
            }
        }
        if (child.waitFor() != 0 || !valid || !missing.isEmpty())
            throw new AssertionError("Private contracts failed or incomplete. Missing " + missing);
        System.out.println("36 private service contracts passed");
    }
}
