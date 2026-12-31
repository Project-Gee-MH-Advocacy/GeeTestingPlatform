import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;
import java.util.function.Consumer;
import java.util.regex.Pattern;
import java.util.stream.IntStream;

/** Contract alignment, offline history, privacy controls and synthetic dashboard inputs. */
final class TestReports {
    private static final Pattern CONTACTS = Pattern.compile(
        "@(?!:|example\\.invalid\\b(?!\\.))|/Users/|[A-F0-9]{8} · SEQ|<template|data:image|"
        + "https?://(?!example\\.invalid/)|\\b\\d{3}[-. ]\\d{3}[-. ]\\d{4}\\b|\\d{10,}|__GEE_INFO__|BEGIN .* KEY");
    private final Assurance qa;

    TestReports() throws IOException { qa = new Assurance(); }

    private static void check(boolean ok) { if (!ok) throw new AssertionError("Offline report check failed"); }
    private static void invalid(Runnable action) {
        try { action.run(); } catch (IllegalArgumentException expected) { return; }
        throw new AssertionError("Invalid record accepted");
    }

    private static Map<String,Object> fields(Object... items) {
        var row = new LinkedHashMap<String,Object>();
        for (int i=0;i<items.length;i+=2) row.put((String)items[i],items[i+1]);
        return row;
    }

    private List<Map<String,Object>> contract() {
        var rows = new ArrayList<Map<String,Object>>();
        for (String name : qa.cases) {
            String[] parts = name.split("/");
            rows.add(fields("mode",parts[0],"id",parts[1],"flags",List.of()));
        }
        return rows;
    }

    private static List<Map<String,Object>> conversations(boolean legacy) {
        var rows = new ArrayList<Map<String,Object>>();
        int ms=1140;
        for (var sample : Gateway.EXPECTED.entrySet()) {
            var row = fields("id",sample.getKey(),"flags",List.of());
            var answers = new ArrayList<Map<String,Object>>();
            for (int i=0;i<sample.getValue();i++) {
                String result = i==1 && sample.getKey().contains("/comfort/") ? "ungraded" : "correct";
                answers.add(fields("checks",3,"ms",ms--,"result",result,"unexpectedRecovery",false));
            }
            if (!legacy) row.put("answers",answers);
            rows.add(row);
        }
        check(ms==0);
        return rows;
    }

    @SuppressWarnings("unchecked")
    private static Map<String,Object> firstAnswer(List<Map<String,Object>> rows) {
        return (Map<String,Object>)((List<?>)rows.get(0).get("answers")).get(0);
    }

    private void verifyAlignment() {
        var cases = contract();
        check(cases.size()==132 && qa.strict(cases).isEmpty());
        cases.get(1).put("flags",List.of("echo"));
        check(qa.strict(cases).equals(Map.of("mac/phn",List.of("echo"))));
        for (var change : List.<Consumer<List<Map<String,Object>>>>of(
                a -> a.remove(0), a -> a.set(0,a.get(1)), a -> a.get(1).put("comment","marker"),
                a -> a.get(1).put("flags",List.of("marker")), a -> a.get(0).put("mode","unexpected"))) {
            var rows = contract();
            change.accept(rows);
            invalid(() -> qa.strict(rows));
        }
        var old = conversations(true);
        check(Assurance.guided(old).equals(Map.of("guided",Map.of())));
        old.get(0).put("flags",List.of("marker"));
        invalid(() -> Assurance.guided(old));
        var rows = conversations(false);
        String id = (String)rows.get(0).get("id");
        rows.get(0).put("flags",List.of("initial-evidence"));
        firstAnswer(rows).putAll(fields("result","wrong","unexpectedRecovery",true,"ms",2111));
        Collections.reverse(rows);
        var report = Assurance.guided(rows);
        check(report.get("wrong").equals(List.of(0)) && report.get("recovery").equals(List.of(0)));
        var ms = (List<?>)report.get("ms");
        check(ms.size()==1140 && ms.get(0).equals(2111) && ((List<?>)report.get("ungraded")).size()==60);
        check(report.get("guided").equals(Map.of(id,List.of("initial-evidence"))));
        for (var change : List.<Consumer<List<Map<String,Object>>>>of(
                a -> a.remove(0), a -> a.set(0,a.get(1)), a -> a.get(0).put("text","marker"),
                a -> firstAnswer(a).put("raw","marker"), a -> a.get(1).remove("answers"))) {
            var bad = conversations(false);
            change.accept(bad);
            invalid(() -> Assurance.guided(bad));
        }
    }

    private static void checkFixtures() throws IOException {
        for (String file : List.of("mac.js","preset.js","guided.js")) {
            String script = Files.readString(Path.of("fixtures",file));
            if ("mac.js".equals(file)) {
                int start = script.indexOf(" const colleges=");
                String directory = script.substring(start,script.indexOf(" function collegeSections(", start));
                for (String expected : List.of("Synthetic directory","physicianComplaint","nurseComplaint","example.invalid/"))
                    check(directory.contains(expected));
                check(!directory.contains("example.test") && !directory.contains("555-0118"));
            }
            check(!CONTACTS.matcher(script).find());
            for (String marker : List.of("user@example.test","https://example.invalid.example.test/",
                    "http://example.test/","202-555-0118","2025550118","<template>","data:image",
                    "/Users/fictional/","00000000 · SEQ"))
                check(CONTACTS.matcher(script + "/*" + marker + "*/").find());
        }
    }

    private static Map<String,Object> preview() {
        return fields("Service","GeeGateway","Suite","PublicPreview",
            "_aws",Map.of("CloudWatchMetrics",List.of(Map.of("Namespace","ProjectGee/Test"))),
            "Answers",28,"CorrectAnswer",26,"WrongAnswer",0,"UngradedAnswer",2,"Friction",0,
            "SlowAnswer",0,"UnexpectedRecovery",0,"HighConfidenceWrong",0,"LowConfidence",4,
            "Confidence",82.143,"ReplyLatency",8.643,"GatewayFailure",0,"ignored","untrusted");
    }

    private static final class Memory implements BuildFeed.Client {
        boolean failing;
        int reads;
        final List<String> lines = new ArrayList<>();
        private void available() { if (failing) throw new IllegalStateException("untrusted"); }
        public List<String> newestFirst(String project) {
            available();
            return IntStream.range(0,20).mapToObj(Integer::toString).toList();
        }
        public List<BuildFeed.Job> builds(List<String> ids) {
            return ids.stream().mapToInt(Integer::parseInt).mapToObj(i ->
                new BuildFeed.Job("preview",i,i!=19,i==19?"IN_PROGRESS":i%2==0?"SUCCEEDED":"FAILED",
                    Instant.EPOCH,Instant.EPOCH.plusSeconds(37),BuildFeed.GROUP,"fixed")).toList();
        }
        public List<String> messages(String group,String stream,String filter,int limit) {
            check(group.equals(BuildFeed.GROUP) && stream.equals("fixed") && limit==12 && filter.equals("\"PublicPreview\""));
            reads++;
            return lines;
        }
        public List<?> releases(boolean patient) { available(); return List.of(); }
    }

    private static void verifyFeed() throws IOException {
        var keys = new HashSet<>(BuildFeed.COUNTERS);
        keys.addAll(List.of("Confidence","ReplyLatency"));
        check(BuildFeed.metrics(preview()).keySet().equals(keys));
        fields("Suite","LiveAnswers","Confidence",Double.NaN,"Answers",true,"Friction",2,"HighConfidenceWrong",1,
            "CorrectAnswer",27,"ReplyLatency",-6,"Service","different").forEach((key,bad) -> {
                var sample = preview();
                sample.put(key,bad);
                invalid(() -> BuildFeed.metrics(sample));
            });
        var failed = preview();
        failed.put("GatewayFailure",1);
        check(BuildFeed.metrics(failed).equals(Map.of("GatewayFailure",1)));
        var client = new Memory();
        var jobs = BuildFeed.completed(client,"preview");
        check(jobs.running().equals(List.of(19)) && jobs.finished().size()==16);
        for (int i=0;i<16;i++) check(jobs.finished().get(i).number()==18-i);
        client.lines.addAll(List.of("ignored line","{\"Suite\":\"Other\"}",Json.stringify(preview())));
        var one = jobs.finished().subList(0,1);
        var result = BuildFeed.production(client,one,List.of());
        check(((Map<?,?>)result.get(0).get("metrics")).get("Answers").equals(28));
        check(!Json.stringify(result).contains("untrusted"));
        check(BuildFeed.production(client,one,result).equals(result) && client.reads==1);
        var changed = preview();
        changed.put("ReplyLatency",80);
        client.lines.add(Json.stringify(changed));
        check(!BuildFeed.production(client,one,List.of()).get(0).containsKey("metrics"));
        var noLogs = new BuildFeed.Job("preview",7,true,"SUCCEEDED",Instant.EPOCH,Instant.EPOCH,null,null);
        check(!BuildFeed.production(client,List.of(noLogs),List.of()).get(0).containsKey("metrics"));
        var saved = fields("asOf","earlier","prodAsOf","earlier","releaseAsOf","earlier","patientAsOf","earlier",
            "builds",List.of(Map.of("number",11)),"production",List.of(Map.of("number",7)),
            "releases",List.of(Map.of()),"patientReleases",List.of(Map.of()));
        var data = new LinkedHashMap<>(saved);
        client.failing = true;
        BuildFeed.sync(data,client,Instant.EPOCH);
        check(data.entrySet().containsAll(saved.entrySet()) && !Json.stringify(data).contains("untrusted"));
        check(data.get("issues").equals(List.of("DEV","PROD","Releases","Project Gee website")));
        Path file = Files.createTempFile("gee-archive-",".html");
        try {
            String start="before<script type=\"application/json\" id=\"gee-feed\">";
            Files.writeString(file,start+"{}</script>after");
            BuildFeed.updateCopy(file,Map.of("tag","</script>"));
            check(Files.readString(file).equals(start+"{\"tag\":\"\\u003c/script>\"}</script>after"));
        } finally { Files.deleteIfExists(file); }
    }

    private Map<String,Object> dashboard() {
        var baseline = contract();
        var rows = conversations(false);
        Collections.reverse(rows);
        var latest = fields("number",3,"contract",qa.strict(baseline));
        latest.putAll(Assurance.guided(rows));
        baseline.get(1).put("flags",List.of("echo"));
        var failed = fields("number",2,"contract",qa.strict(baseline));
        var legacy = fields("number",1,"contract",latest.get("contract"));
        legacy.putAll(Assurance.guided(conversations(true)));
        return fields("contract",qa.cases,"guided",Gateway.EXPECTED,"builds",List.of(latest,failed,legacy),
            "traffic",Activity.exampleReport());
    }

    public static void main(String[] args) throws Exception {
        var tests = new TestReports();
        if (args.length==1 && args[0].equals("dashboard")) {
            System.out.println(BuildFeed.pack(tests.dashboard()));
            return;
        }
        if (args.length!=0) throw new IllegalArgumentException("Expected no arguments or dashboard");
        tests.verifyAlignment();
        verifyFeed();
        checkFixtures();
        System.out.println("PASS assurance, build history, archive export and fixture isolation");
    }
}
