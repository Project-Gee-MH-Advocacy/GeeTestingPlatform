import java.io.IOException;
import java.nio.channels.FileChannel;
import java.nio.file.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;

/** In-memory model for refreshing the two synthetic build histories and an offline HTML archive. */
final class BuildFeed {
    static final String GROUP = "fictional-reports";
    static final List<String> COUNTERS = List.of("Answers","CorrectAnswer","WrongAnswer","UngradedAnswer",
        "Friction","SlowAnswer","UnexpectedRecovery","HighConfidenceWrong","LowConfidence","GatewayFailure");
    private static final Set<String> FINAL = Set.of("SUCCEEDED","FAILED","STOPPED","TIMED_OUT","FAULT");
    private static final String TAG = "<script type=\"application/json\" id=\"gee-feed\">";
    record Job(String project, int number, boolean complete, String status, Instant start, Instant end,
               String group, String stream) {}
    record History(List<Job> finished, List<Integer> running) {}
    interface Client {
        List<String> newestFirst(String project);
        List<Job> builds(List<String> ids);
        List<String> messages(String group, String stream, String filter, int limit);
        List<?> releases(boolean patient);
    }

    static String pack(Object data) {
        return Json.stringify(data).replace("<", "\\u003c");
    }

    static void updateCopy(Path file, Object data) throws IOException {
        if (!Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)) return;
        String html = Files.readString(file);
        int tag = html.indexOf(TAG);
        if (tag < 0) return;
        int start = tag + TAG.length(), end = html.indexOf("</script>",start);
        String replacement = pack(data);
        if (end < 0 || html.substring(start,end).equals(replacement)) return;
        replaceIfUnchanged(file, html, html.substring(0,start) + replacement + html.substring(end));
    }

    static void replaceIfUnchanged(Path file, String html, String updated) throws IOException {
        Path temp = Files.createTempFile(file.toAbsolutePath().getParent(), ".gee-", ".html");
        try {
            Files.writeString(temp,updated);
            try (var channel = FileChannel.open(temp,StandardOpenOption.WRITE)) { channel.force(true); }
            if (Files.readString(file).equals(html))
                Files.move(temp,file,StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
        } finally {
            Files.deleteIfExists(temp);
        }
    }

    static History completed(Client client, String project) {
        var ids = client.newestFirst(project).stream().limit(32).toList();
        if (ids.isEmpty()) return new History(List.of(),List.of());
        var jobs = client.builds(ids).stream().sorted(Comparator.comparingInt(Job::number).reversed()).toList();
        Gateway.require(jobs.size() == ids.size() && jobs.stream().allMatch(j -> project.equals(j.project())));
        var done = jobs.stream().filter(j -> j.complete() && j.end()!=null && FINAL.contains(j.status())).limit(16).toList();
        var running = jobs.stream().filter(j -> "IN_PROGRESS".equals(j.status())).map(Job::number).toList();
        return new History(done,running);
    }

    private static boolean inRange(Object value, int limit) {
        return value instanceof Number n && n.doubleValue() >= 0 && n.doubleValue() <= limit;
    }

    static Map<String,Object> metrics(Object input) {
        Gateway.require(input instanceof Map<?,?>);
        var event = (Map<?,?>) input;
        Gateway.require("PublicPreview".equals(event.get("Suite")) && "GeeGateway".equals(event.get("Service")));
        Gateway.require(event.get("_aws") instanceof Map<?,?> aws && aws.get("CloudWatchMetrics") instanceof List<?> rows
            && !rows.isEmpty() && rows.get(0) instanceof Map<?,?> first && "ProjectGee/Test".equals(first.get("Namespace")));
        if (Integer.valueOf(1).equals(event.get("GatewayFailure"))) return Map.of("GatewayFailure",1);
        var out = new LinkedHashMap<String,Object>();
        for (String key : COUNTERS) {
            Gateway.require(event.get(key) instanceof Integer && inRange(event.get(key),28));
            out.put(key,event.get(key));
        }
        Gateway.require(out.get("Answers").equals(28) && out.get("GatewayFailure").equals(0));
        Gateway.require((int)out.get("CorrectAnswer")+(int)out.get("WrongAnswer")+(int)out.get("UngradedAnswer")==28);
        Gateway.require((int)out.get("HighConfidenceWrong") <= (int)out.get("WrongAnswer"));
        int slow = (int)out.get("SlowAnswer"), recovery = (int)out.get("UnexpectedRecovery"), friction = (int)out.get("Friction");
        Gateway.require(Math.max(slow,recovery) <= friction && friction <= slow + recovery);
        Gateway.require(inRange(event.get("Confidence"),100) && inRange(event.get("ReplyLatency"),60000));
        out.put("Confidence",event.get("Confidence"));
        out.put("ReplyLatency",event.get("ReplyLatency"));
        return out;
    }

    private static String stamp(Instant instant) {
        return instant.truncatedTo(ChronoUnit.SECONDS).toString();
    }

    static List<Map<String,Object>> production(Client client, List<Job> jobs, List<Map<String,Object>> previous) {
        var records = new ArrayList<Map<String,Object>>();
        for (var job : jobs) {
            var row = new LinkedHashMap<String,Object>();
            row.put("number",job.number());
            row.put("status",job.status());
            row.put("start",stamp(job.start()));
            row.put("end",stamp(job.end()));
            row.put("seconds",Math.round(Duration.between(job.start(),job.end()).toMillis()/1000.0));
            var cached = previous.stream().filter(old -> row.get("number").equals(old.get("number"))
                && row.get("end").equals(old.get("end")) && old.containsKey("metrics")).findFirst();
            if (cached.isPresent()) { records.add(cached.get()); continue; }
            if (GROUP.equals(job.group()) && job.stream()!=null && !job.stream().isEmpty()) {
                try {
                    var reports = new HashSet<Map<String,Object>>();
                    for (String text : client.messages(GROUP, job.stream(), "\"PublicPreview\"", 12)) {
                        int start = text.indexOf('{');
                        if (start < 0) continue;
                        try {
                            reports.add(metrics(Json.parse(text.substring(start))));
                        } catch (IllegalArgumentException ignored) {
                            // Retain no unstructured log content.
                        }
                    }
                    if (reports.size()==1) row.put("metrics",reports.iterator().next());
                } catch (RuntimeException unavailable) { row.put("metricsUnavailable",true); }
            }
            records.add(row);
        }
        return records;
    }

    @SuppressWarnings("unchecked")
    static void sync(Map<String,Object> data, Client client, Instant now) {
        var issues = new ArrayList<String>();
        for (boolean prod : List.of(false,true)) {
            String project = prod ? "PROD" : "DEV", key = prod ? "production" : "builds";
            try {
                var history = completed(client,project);
                var old = (List<Map<String,Object>>)data.getOrDefault(key,List.of());
                var jobs = history.finished();
                Gateway.require(old.isEmpty() || (!jobs.isEmpty() && jobs.get(0).number() >= (int)old.get(0).get("number")));
                data.put(key,prod ? production(client,jobs,old)
                    : jobs.stream().map(j -> Map.of("number",j.number(),"status",j.status())).toList());
                data.put(key+"Running",history.running());
                data.put(prod ? "prodAsOf" : "asOf",stamp(now));
            } catch (RuntimeException failure) { issues.add(project); }
        }
        for (boolean patient : List.of(false,true)) {
            try {
                data.put(patient ? "patientReleases" : "releases",client.releases(patient));
                data.put(patient ? "patientAsOf" : "releaseAsOf",stamp(now));
            } catch (RuntimeException failure) { issues.add(patient ? "Project Gee website" : "Releases"); }
        }
        data.put("issues",issues);
        data.put("polled",stamp(now));
    }
}
