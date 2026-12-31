import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Local field checks for synthetic requests only. No credentials, SDK clients or network. */
final class Monitoring {
    private static final String ACCOUNT = "000000000000";
    private final Map<?, ?> shapes;
    private final String root;

    private Monitoring(Map<?, ?> model) {
        shapes = (Map<?, ?>) model.get("shapes");
        root = (String) model.get("root");
    }

    private static void require(boolean valid) {
        if (!valid) throw new IllegalArgumentException("Invalid synthetic monitoring request");
    }

    private static void bounds(Map<?, ?> shape, double value) {
        require(Double.isFinite(value));
        if (shape.get("min") instanceof Number min) require(value >= min.doubleValue());
        if (shape.get("max") instanceof Number max) require(value <= max.doubleValue());
    }

    private void validate(String name, Object value) {
        var shape = (Map<?, ?>) shapes.get(name);
        switch ((String) shape.get("type")) {
            case "structure" -> {
                require(value instanceof Map<?, ?>);
                var object = (Map<?, ?>) value;
                var fields = (Map<?, ?>) shape.get("fields");
                require(object.keySet().containsAll((List<?>) shape.get("required")));
                require(fields.keySet().containsAll(object.keySet()));
                object.forEach((key, member) -> validate((String) fields.get(key), member));
            }
            case "list" -> {
                require(value instanceof List<?>);
                var items = (List<?>) value;
                bounds(shape, items.size());
                for (Object member : items) validate((String) shape.get("item"), member);
            }
            case "string" -> {
                require(value instanceof String);
                var text = (String) value;
                bounds(shape, text.codePointCount(0, text.length()));
                if (shape.get("enum") instanceof List<?> options) require(options.contains(text));
                if (shape.get("pattern") instanceof String pattern) require(text.matches(pattern));
            }
            case "integer" -> {
                require(value instanceof Integer);
                bounds(shape, (int) value);
            }
            case "double" -> {
                require(value instanceof Number);
                bounds(shape, ((Number) value).doubleValue());
            }
            default -> throw new AssertionError("No validator for " + name);
        }
    }

    private void reject(Map<String, Object> request, String field, Object replacement) {
        var incomplete = new HashMap<>(request);
        if (replacement == null) incomplete.remove(field);
        else incomplete.put(field, replacement);
        try {
            validate(root, incomplete);
        } catch (IllegalArgumentException expected) {
            return;
        }
        throw new AssertionError("Accepted malformed field " + field);
    }

    private void alarm(String name, String metric, int threshold) {
        boolean function = metric.equals("Errors");
        var alarm = new HashMap<String, Object>();
        alarm.put("AlarmName", name);
        alarm.put("MetricName", metric);
        alarm.put("Namespace", function ? "AWS/Lambda" : "AWS/ApiGateway");
        alarm.put("Dimensions", List.of(Map.of("Name", function ? "FunctionName" : "ApiId", "Value", "test-" + name)));
        alarm.put("Period", 300);
        alarm.put("EvaluationPeriods", 1);
        alarm.put("Threshold", threshold);
        alarm.put("ComparisonOperator", "GreaterThanOrEqualToThreshold");
        alarm.put("TreatMissingData", "missing");
        alarm.put("AlarmActions", List.of("arn:aws:sns:ca-central-1:" + ACCOUNT + ":synthetic"));
        if (name.equals("delay")) alarm.put("ExtendedStatistic", "p95");
        else alarm.put("Statistic", "Sum");
        validate(root, alarm);
        reject(alarm, "AlarmName", null);
        reject(alarm, "Period", 0);
        reject(alarm, "Dimensions", List.of(Map.of("Name", "ApiId")));
        reject(alarm, "Threshold", "high");
        reject(alarm, "UnknownField", true);
    }

    private void budget() {
        var alerts = new ArrayList<>();
        for (int threshold : List.of(50, 80, 100)) {
            var notification = Map.of("NotificationType", "ACTUAL", "ComparisonOperator", "GREATER_THAN",
                                      "Threshold", threshold, "ThresholdType", "PERCENTAGE");
            var subscribers = List.of(Map.of("SubscriptionType", "EMAIL", "Address", "test@example.invalid"));
            alerts.add(Map.of("Notification", notification, "Subscribers", subscribers));
        }
        var limit = Map.of("Amount", "10", "Unit", "USD");
        var details = Map.of("BudgetName", "test", "BudgetType", "COST", "TimeUnit", "MONTHLY", "BudgetLimit", limit);
        var budget = Map.<String, Object>of("AccountId", ACCOUNT, "Budget", details, "NotificationsWithSubscribers", alerts);
        validate(root, budget);
        reject(budget, "AccountId", null);
        reject(budget, "AccountId", "short");
        reject(budget, "Budget", Map.of("BudgetName", "test"));
        reject(budget, "NotificationsWithSubscribers", List.of(Map.of("Subscribers", List.of())));
    }

    public static void main(String[] args) throws IOException {
        var input = Files.readString(Path.of(System.getProperty("gee.beta", "beta"), "monitoring-shapes.json"));
        var models = (Map<?, ?>) Json.parse(input);
        var alarms = new Monitoring((Map<?, ?>) models.get("PutMetricAlarm"));
        alarms.alarm("api", "5xx", 2);
        alarms.alarm("delay", "Latency", 2000);
        alarms.alarm("handler", "Errors", 1);
        alarms.alarm("answers", "Errors", 1);
        new Monitoring((Map<?, ?>) models.get("CreateBudget")).budget();
        System.out.println("Checked 4 alarms, 3 budget notifications and 24 malformed requests offline");
    }
}
