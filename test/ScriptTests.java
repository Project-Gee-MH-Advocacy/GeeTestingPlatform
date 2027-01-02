import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

/** Run each tracked shell entry point's Java test in its own JVM. JDK 21, no dependencies. */
public final class ScriptTests {
    private static final Path JDK = Path.of(System.getProperty("java.home"));
    private static final String TEST_DIR = "test/scripts/";
    private static final String DOCS = "documentation/";
    private static final Pattern SHELL = Pattern.compile("^#![ \\t]*[^\\r\\n]*[/ \\t](?:bash|sh)(?:[ \\t\\r\\n]|$)");
    private static final List<String> REPOS = List.of("GeeAgentBusinessLogicImpl", "GeeAgentFactChecker",
            "GeeAgentIntegrationTests", "GeeAgentMCP", "GeeAgentOrchestrator", "GeeAgentPatientJourneyTests",
            "GeeAgentTelemetry", "GeeAwsInfrastructureCDK", "GeeBackendService", "GeeDeveloperTools",
            "GeeFrontendWebApplication",
            "GeeLargeLanguageModelPrompts", "GeePrivacySafeguards", "GeeTechnicalDocumentation", "GeeTestingPlatform");

    public static void main(String[] args) throws Exception {
        if (Runtime.version().feature() != 21) throw new IllegalStateException("Use JDK 21");
        if (args.length == 1 && args[0].equals("--list")) {
            REPOS.stream().sorted().forEach(System.out::println);
            return;
        }
        String usage = "Usage: java test/ScriptTests.java [--list | --all | REPO_PATH]";
        if (args.length == 1 && (args[0].equals("--help") || args[0].equals("-h"))) {
            System.out.println(usage);
            System.out.println("Check this checkout by default. Use --list to see which siblings --all needs.");
            return;
        }
        Path here = Path.of(System.getProperty("jdk.launcher.sourcefile")).toRealPath().getParent().getParent();
        List<Path> roots = switch (args.length) {
            case 0 -> List.of(here);
            case 1 -> args[0].equals("--all") ? REPOS.stream().map(here::resolveSibling).toList()
                    : List.of(Path.of(args[0]));
            default -> throw new IllegalArgumentException(usage);
        };
        int count = 0;
        for (Path root : roots) count += verify(root.toRealPath());
        System.out.printf("Passed %d shell script tests in %d %s%n", count, roots.size(),
                roots.size() == 1 ? "repo" : "repos");
    }

    private static boolean shell(Path path) throws IOException {
        String file = path.getFileName().toString();
        if (file.endsWith(".sh") || file.endsWith(".bash")) return true;
        try (var input = Files.newInputStream(path)) {
            return SHELL.matcher(new String(input.readNBytes(256), StandardCharsets.US_ASCII)).find();
        }
    }

    private static String testName(String relative) {
        StringBuilder name = new StringBuilder();
        for (String part : relative.split("[^a-zA-Z0-9]+")) {
            if (!part.isEmpty()) name.append(Character.toUpperCase(part.charAt(0)))
                    .append(part.substring(1).toLowerCase(Locale.ROOT));
        }
        if (name.isEmpty() || !Character.isJavaIdentifierStart(name.charAt(0))) name.insert(0, "Script");
        return name + "Test";
    }

    private static int verify(Path root) throws Exception {
        if (!Files.exists(root.resolve(".git"))) throw new IOException("Expected a Git checkout at " + root);
        Process git = new ProcessBuilder("git", "ls-files", "--cached", "--others", "--exclude-standard", "-z")
                .directory(root.toFile()).redirectError(ProcessBuilder.Redirect.INHERIT).start();
        String paths = new String(git.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        if (git.waitFor() != 0) throw new IOException("Cannot list " + root);
        var scripts = new TreeMap<String, String>();
        var tests = new TreeSet<String>();
        var files = new ArrayList<String>();
        for (String relative : paths.split("\0")) {
            Path path = root.resolve(relative);
            String local = relative.startsWith(DOCS) ? relative.substring(DOCS.length()) : relative;
            if (!Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS)) {
                if (relative.endsWith(".sh") || relative.endsWith(".bash") || local.startsWith(TEST_DIR)) {
                    throw new IOException("Missing or linked script or test " + path);
                }
                continue;
            }
            if (local.startsWith(TEST_DIR) && relative.endsWith(".java")) {
                files.add(relative);
                if (relative.endsWith("Test.java")) tests.add(relative);
            }
            if (shell(path)) {
                String previous = scripts.put(testName(local), relative);
                if (previous != null) throw new IOException("Test name collision for " + previous + " and " + relative);
            }
        }
        for (var entry : scripts.entrySet()) {
            String prefix = entry.getValue().startsWith(DOCS) ? DOCS : "";
            String file = prefix + TEST_DIR + entry.getKey() + ".java";
            if (!tests.remove(file)) throw new IOException(root + " needs " + file + " for " + entry.getValue());
        }
        if (!tests.isEmpty()) throw new IOException("Tests without a matching script in " + root + ": " + tests);
        if (scripts.isEmpty()) throw new IOException("No scripts found in " + root);

        Path work = Files.createTempDirectory("gee-shell-").toRealPath();
        try {
            Path classes = Files.createDirectory(work.resolve("classes"));
            Path home = Files.createDirectory(work.resolve("home"));
            var compiler = new ArrayList<>(List.of(JDK.resolve("bin/javac").toString(), "--release", "21",
                    "-encoding", "UTF-8", "-proc:none", "-Xlint:all", "-Werror", "-d", classes.toString()));
            compiler.addAll(files);
            run(root, home, compiler);
            for (var entry : scripts.entrySet()) {
                run(root, home, List.of(JDK.resolve("bin/java").toString(), "-ea", "-Djava.io.tmpdir=" + work,
                        "-cp", classes.toString(), entry.getKey()));
                System.out.println("PASS " + root.getFileName() + "/" + entry.getValue());
            }
        } finally {
            try (var pathsToDelete = Files.walk(work)) {
                for (Path path : pathsToDelete.sorted(Comparator.reverseOrder()).toList()) Files.delete(path);
            }
        }
        return scripts.size();
    }

    private static void run(Path root, Path home, List<String> command) throws Exception {
        var builder = new ProcessBuilder(command).directory(root.toFile()).inheritIO();
        builder.environment().clear();
        builder.environment().putAll(Map.of("HOME", home.toString(), "TMPDIR", home.getParent().toString(),
                "JAVA_HOME", JDK.toString(), "PATH", JDK.resolve("bin") + ":" + System.getenv("PATH"),
                "LANG", "en_US.UTF-8", "AWS_EC2_METADATA_DISABLED", "true"));
        if (root.getFileName().toString().equals("GeeAgentBusinessLogicImpl")) {
            builder.environment().put("GEE_SOURCES", root.getParent().toString());
        }
        Process child = builder.start();
        try {
            if (!child.waitFor(180, TimeUnit.SECONDS)) throw new IOException("Timeout running " + command);
            if (child.exitValue() != 0) throw new IOException("Failed in " + root + " running " + command);
        } finally {
            if (child.isAlive()) {
                child.descendants().forEach(ProcessHandle::destroyForcibly);
                child.destroyForcibly().waitFor();
            }
        }
    }
}
