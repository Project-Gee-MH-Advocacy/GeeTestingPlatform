import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import javax.xml.parsers.DocumentBuilderFactory;
import org.w3c.dom.Element;

/** JDK 21 source launcher. Measure each checkout with fresh classes and execution data. */
public final class JavaCoverage {
    private static final Path JDK = Path.of(System.getProperty("java.home"));
    private static final Map<String, String> AGENTS = Map.of(
            "GeeAgentFactChecker", "com.projectgee.factchecker.FactCheckerTest",
            "GeeAgentMCP", "com.projectgee.mcp.LookupTest",
            "GeeAgentOrchestrator", "com.projectgee.orchestration.OrchestrationTest",
            "GeeAgentTelemetry", "com.projectgee.telemetry.AttemptMetricsTest");
    private static final List<String> REPOS = List.of("GeeAgentBusinessLogicImpl", "GeeAgentFactChecker",
            "GeeAgentIntegrationTests", "GeeAgentMCP",
            "GeeAgentOrchestrator", "GeeAgentPatientJourneyTests", "GeeAgentTelemetry", "GeeAwsInfrastructureCDK",
            "GeeTestingPlatform", "GeeDeveloperTools", "GeeFrontendWebApplication", "GeeLargeLanguageModelPrompts",
            "GeePrivacySafeguards", "GeeTechnicalDocumentation", "GeeBackendService");
    private final Path root, tools, work;
    private final List<String> files;

    private JavaCoverage(Path root, Path tools, Path work) throws Exception {
        this.root = root.toRealPath();
        this.tools = tools;
        this.work = work;
        if (!Files.exists(root.resolve(".git"))) throw new IOException("Missing checkout " + root);
        var git = new ProcessBuilder("git", "ls-files", "-z", "--cached", "--others",
                "--exclude-standard").directory(root.toFile()).redirectError(ProcessBuilder.Redirect.INHERIT).start();
        String paths = new String(git.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        if (git.waitFor() != 0) throw new IOException("Cannot list " + root);
        files = Arrays.stream(paths.split("\0")).filter(s -> !s.isEmpty()).sorted().toList();
    }

    private void run(Path cwd, Map<String, String> options, String... args) throws Exception {
        var process = new ProcessBuilder(args).directory(cwd.toFile()).inheritIO();
        var env = process.environment();
        env.clear();
        env.putAll(Map.of("JAVA_HOME", JDK.toString(), "LANG", "en_US.UTF-8",
                "HOME", work.toString(), "TMPDIR", work.toString(),
                "PATH", JDK.resolve("bin") + File.pathSeparator + System.getenv("PATH"),
                "AWS_EC2_METADATA_DISABLED", "true"));
        env.putAll(options);
        var child = process.start();
        if (!child.waitFor(5, TimeUnit.MINUTES)) {
            child.descendants().forEach(ProcessHandle::destroyForcibly);
            child.destroyForcibly().waitFor();
            throw new IOException("Timed out in " + cwd);
        }
        if (child.exitValue() != 0) throw new IOException("Failed in " + cwd + " (" + args[0] + ")");
    }

    private void compile(Path classes, Path dependencies, List<String> sources) throws Exception {
        Files.createDirectories(classes);
        var command = new ArrayList<>(List.of("javac", "--release", "21", "-proc:none", "-encoding",
                "UTF-8", "-Xlint:all", "-Werror", "-sourcepath", "", "-classpath", dependencies.toString(),
                "-d", classes.toString()));
        command.addAll(sources);
        run(root, Map.of(), command.toArray(String[]::new));
    }

    private String instrument(String part) {
        return "-javaagent:" + tools.resolve("jacocoagent.jar") + "=destfile=" + work.resolve(part + ".exec");
    }

    private void test(Path cwd, String... args) throws Exception {
        var command = new ArrayList<>(List.of("java", "-ea", instrument("main"),
                "-Djava.io.tmpdir=" + work, "-cp", work.resolve("main") + File.pathSeparator + work.resolve("tests")));
        command.addAll(List.of(args));
        run(cwd, Map.of(), command.toArray(String[]::new));
    }

    private void platform() throws Exception {
        for (String name : List.of("com.projectgee.testing.AgentContractTest", "TestReports",
                "TestActivity", "TestMetrics", "TestGateway", "Monitoring", "PlatformTest")) {
            test(root, name);
        }
        test(root.resolve("services"), "ServiceCases", "public");
        test(root.resolve("services"), "ServiceBoundaryTest");
        test(root, "-Djdk.launcher.sourcefile=" + root.resolve("services/Run.java"), "Run");
    }

    static boolean testSource(String file) {
        return file.startsWith("test/") || file.contains("/test/") || file.startsWith("ci/tests/")
                || file.startsWith("outputs/tests/") || file.startsWith("services/cases/")
                || file.matches("(ci|outputs/AWS/.+|telemetry|tests)/Test[A-Z][^/]*\\.java");
    }

    private Counts measure(String name) throws Exception {
        var sources = files.stream().filter(s -> s.endsWith(".java") && !s.startsWith("test/scripts/")).toList();
        var main = sources.stream().filter(s -> !testSource(s)).toList();
        if (name.equals("GeeBackendService")) return backend(main);
        if (name.equals("GeeAgentBusinessLogicImpl")) return businessLogic(main, sources);
        if (AGENTS.containsKey(name) || name.equals("GeeAwsInfrastructureCDK") || name.equals("GeeTestingPlatform")) {
            Path app = work.resolve("main");
            compile(app, app, main);
            compile(work.resolve("tests"), app, sources.stream().filter(JavaCoverage::testSource).toList());
            if (name.equals("GeeTestingPlatform")) platform();
            else if (name.equals("GeeAwsInfrastructureCDK")) test(root, "-Dgee.test.agent=" + instrument("main"), "DevTest");
            else test(root, AGENTS.get(name));
            return report("main");
        }
        if (!main.isEmpty()) throw new IOException("Add a Java suite for " + name + " " + main);
        return null;
    }

    private Path copyAgent() throws IOException {
        Path build = work.resolve("copy");
        for (String file : files) {
            if (!file.startsWith("agent/")) continue;
            Path target = build.resolve(file);
            Files.createDirectories(target.getParent());
            Files.copy(root.resolve(file), target);
        }
        return build;
    }

    private Counts businessLogic(List<String> main, List<String> sources) throws Exception {
        // Use the backend's verified dependencies, never its pinned copy of the code under test.
        Path build = new JavaCoverage(root.resolveSibling("GeeBackendService"), tools, work).copyAgent();
        run(build, Map.of("GEE_SOURCES", root.getParent().toString()), "bash", "agent/build.sh", "--logic-only");
        // The prompt failure tests load the library in isolation, with all its dependencies in one location.
        Path app = Files.createDirectory(work.resolve("main"));
        run(app, Map.of(), "jar", "xf", build.resolve("agent/build/GeeAgentBusinessLogicImpl.jar").toString(),
                "com/projectgee/factchecker", "com/projectgee/orchestration", "com/projectgee/rpc", "rpc", "prompts");
        compile(app, app, main);
        compile(work.resolve("tests"), app, sources.stream().filter(JavaCoverage::testSource).toList());
        test(root, "com.projectgee.businesslogic.BusinessLogicTest");
        // Move only the three imported packages out of the report, retaining unexecuted local classes.
        for (String dependency : List.of("factchecker", "orchestration", "rpc")) {
            Files.move(app.resolve("com/projectgee").resolve(dependency), work.resolve(dependency));
        }
        return report("main");
    }

    private Counts backend(List<String> main) throws Exception {
        String workers = "outputs/AWS/gee-com/ai/workers/";
        var runtime = main.stream().filter(s -> !s.startsWith("agent/") && !s.startsWith(workers)).toList();
        compile(work.resolve("main"), work.resolve("main"), runtime);
        var options = Map.of("JDK_JAVA_OPTIONS", "\"" + instrument("main") + "\"");
        run(root, options, "bash", "outputs/AWS/gee-com/build.sh", "test");
        run(root, options, "bash", "outputs/AWS/gee-com/build.sh", "sites", work.resolve("sites").toString());
        Path offline = Files.createDirectory(work.resolve("offline"));
        run(root, options, "bash", "outputs/AWS/gee-com/build.sh", "patient",
                offline.resolve("home.html").toString(), "--offline");
        try (var pages = Files.list(offline)) {
            if (pages.count() != 9) throw new IOException("Expected nine offline pages");
        }
        run(root, options, "bash", "outputs/AWS/prod/gateway/monitor.sh", "--test");
        run(root, options, "bash", "outputs/tests/gee_contract/contract.sh", "unit");
        run(root, options, "bash", "outputs/tests/services.sh", "all");
        run(root, options, "bash", "outputs/tests/services.sh", "web");
        run(root, options, "bash", "ci/dispatch.sh", "--test");
        run(root, options, "bash", "ci/production-preview.sh", "--test");
        run(root, options, "bash", "ci/release.sh", "test");
        // These two applications ship independent default-package Json and AwsClient classes.
        Path jar = work.resolve("workers.jar");
        run(root, Map.of("JDK_JAVA_OPTIONS", "\"" + instrument("workers") + "\""),
                "bash", workers + "build.sh", jar.toString());
        Path workerClasses = Files.createDirectory(work.resolve("workers"));
        run(workerClasses, Map.of(), "jar", "xf", jar.toString());
        for (String source : main) {
            if (source.startsWith(workers) && !Files.isRegularFile(workerClasses.resolve(
                    source.substring(workers.length()).replaceFirst("\\.java$", ".class")))) {
                throw new IOException("Worker source absent from coverage: " + source);
            }
        }
        // Resolve the pinned sibling inputs locally. Never write to the checkout's build directory.
        Path build = copyAgent();
        run(build, Map.of("GEE_SOURCES", root.getParent().toString(),
                "JDK_JAVA_OPTIONS", "\"" + instrument("agent") + "\""), "bash", "agent/build.sh");
        Path agent = Files.createDirectory(work.resolve("agent"));
        run(agent, Map.of(), "jar", "xf", build.resolve("agent/build/agent.jar").toString(),
                "com/projectgee/backend", "com/projectgee/rpc");
        for (String source : main) {
            if (!source.startsWith("agent/")) continue;
            int offset = source.indexOf("/src/main/java/");
            if (offset < 0 || !Files.isRegularFile(agent.resolve(
                    source.substring(offset + "/src/main/java/".length()).replaceFirst("\\.java$", ".class")))) {
                throw new IOException("Agent source absent from coverage: " + source);
            }
        }
        return report("main").plus(report("workers")).plus(report("agent"));
    }

    record Counts(long branches, long missed, long lines, long uncovered) {
        Counts plus(Counts other) {
            return new Counts(branches + other.branches, missed + other.missed,
                    lines + other.lines, uncovered + other.uncovered);
        }

        boolean passes() {
            return missed == 0 && lines > 0 && lines * 10 >= 9 * (lines + uncovered);
        }
    }

    private Counts report(String part) throws Exception {
        Path xml = work.resolve(part + ".xml");
        run(root, Map.of(), "java", "-jar", tools.resolve("jacococli.jar").toString(),
                "report", work.resolve(part + ".exec").toString(), "--classfiles", work.resolve(part).toString(),
                "--xml", xml.toString(), "--csv", work.resolve(part + ".csv").toString());
        var factory = DocumentBuilderFactory.newInstance();
        factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
        factory.setAttribute(javax.xml.XMLConstants.ACCESS_EXTERNAL_DTD, "");
        factory.setAttribute(javax.xml.XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
        var report = factory.newDocumentBuilder().parse(xml.toFile()).getDocumentElement();
        Counts counts = new Counts(0, 0, 0, 0);
        for (var node = report.getFirstChild(); node != null; node = node.getNextSibling()) {
            if (!(node instanceof Element e) || !e.getTagName().equals("counter")) continue;
            long covered = Long.parseLong(e.getAttribute("covered"));
            long missed = Long.parseLong(e.getAttribute("missed"));
            counts = counts.plus(switch (e.getAttribute("type")) {
                case "BRANCH" -> new Counts(covered, missed, 0, 0);
                case "LINE" -> new Counts(0, 0, covered, missed);
                default -> new Counts(0, 0, 0, 0);
            });
        }
        if (counts.lines + counts.uncovered == 0) throw new IOException("Empty report " + xml);
        return counts;
    }

    public static void main(String[] args) throws Exception {
        if (Runtime.version().feature() != 21) throw new IllegalStateException("Use JDK 21");
        if (args.length == 1 && args[0].equals("--list")) {
            REPOS.stream().sorted().forEach(System.out::println);
            return;
        }
        String usage = "Usage: java test/JavaCoverage.java JACOCO_LIB (--all | REPO_NAME)";
        if (args.length == 1 && (args[0].equals("--help") || args[0].equals("-h"))) {
            System.out.println(usage);
            System.out.println("Use --list alone for repository names. JACOCO_LIB is the JaCoCo 0.8.16 lib directory.");
            return;
        }
        if (args.length != 2 || !(args[1].equals("--all") || REPOS.contains(args[1]))) {
            throw new IllegalArgumentException(usage + " or use --list alone");
        }
        Path tools = Path.of(args[0]).toRealPath();
        for (String jar : List.of("jacocoagent.jar", "jacococli.jar")) {
            if (!Files.isRegularFile(tools.resolve(jar))) throw new IOException("Missing " + jar);
        }
        Path parent = Path.of(System.getProperty("jdk.launcher.sourcefile")).toRealPath().getParent().getParent().getParent();
        var failed = new ArrayList<String>();
        for (String repo : args[1].equals("--all") ? REPOS : List.of(args[1])) {
            Path work = Files.createTempDirectory("coverage-" + repo + "-");
            try {
                var result = new JavaCoverage(parent.resolve(repo), tools, work).measure(repo);
                if (result == null) System.out.println("N/A " + repo + " (no production Java)");
                else {
                    System.out.printf("%s %s branches %d/%d lines %d/%d%n", result.passes() ? "PASS" : "FAIL",
                            repo, result.branches, result.branches + result.missed,
                            result.lines, result.lines + result.uncovered);
                    if (!result.passes()) failed.add(repo);
                }
            } catch (Exception ex) {
                ex.printStackTrace();
                failed.add(repo);
            } finally {
                try (var paths = Files.walk(work)) {
                    for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) {
                        if (path.getParent().equals(work) && path.toString().matches(".*\\.(xml|csv)")) continue;
                        if (!path.equals(work)) Files.delete(path);
                    }
                }
                try (var entries = Files.list(work)) {
                    if (entries.findAny().isPresent()) System.out.println("Reports " + work);
                    else Files.delete(work);
                }
            }
        }
        if (!failed.isEmpty()) throw new AssertionError("Coverage failed for " + failed);
    }
}
