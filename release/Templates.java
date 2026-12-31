import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import java.util.regex.*;

/** Offline checks for the project's JSON and block-style YAML CloudFormation templates. */
final class Templates {
    private static final String FUNCTION = "AWS::Lambda::Function";
    private static final Pattern HANDLER = Pattern.compile("[A-Za-z_$][\\w$.]*::[A-Za-z_$][\\w$]*");
    private static final Pattern TYPE = Pattern.compile("AWS::[A-Za-z0-9]+::[A-Za-z0-9]+");
    private static void require(boolean ok, Object where) {
        if (!ok) throw new IllegalArgumentException("Invalid template section, type or Java 21 package at " + where);
    }

    private static void json(String text) {
        var root = (Map<?,?>) Json.parse(text);
        var resources = (Map<?,?>) root.get("Resources");
        require(resources != null && !resources.isEmpty(), "Resources");
        resources.forEach((id, item) -> {
            var resource = (Map<?,?>) item;
            String type = (String) resource.get("Type");
            require(id.toString().matches("[A-Za-z0-9]+") && type != null && TYPE.matcher(type).matches(), id);
            if (!FUNCTION.equals(type)) return;
            var properties = (Map<?,?>) resource.get("Properties");
            require(properties != null && "java21".equals(properties.get("Runtime")) &&
                    HANDLER.matcher(String.valueOf(properties.get("Handler"))).matches(), id);
            var code = (Map<?,?>) properties.get("Code");
            require(code != null && !code.containsKey("ZipFile") && code.get("S3Bucket") != null && code.get("S3Key") != null, id);
        });
        var refs = new HashSet<Object>(resources.keySet());
        if (root.get("Parameters") instanceof Map<?,?> params) refs.addAll(params.keySet());
        validateRefs(root, refs);
    }
    private static void validateRefs(Object value, Set<?> refs) {
        if (value instanceof List<?> list) list.forEach(row -> validateRefs(row, refs));
        if (value instanceof Map<?,?> map) {
            if (map.get("Ref") instanceof String key)
                require(key.startsWith("AWS::") || refs.contains(key), key);
            if (map.get("Fn::GetAtt") instanceof List<?> path)
                require(path.size() == 2 && refs.contains(path.getFirst()), "Fn::GetAtt");
            map.values().forEach(row -> validateRefs(row, refs));
        }
    }

    private static void yaml(String text) {
        var sections = new HashSet<String>();
        var ids = new HashSet<String>();
        var resources = new LinkedHashMap<String,StringBuilder>();
        String section = "", id = null;
        for (String line : text.lines().toList()) {
            if (line.isBlank() || line.stripLeading().startsWith("#")) continue;
            require(!line.startsWith("\t") && !line.stripLeading().startsWith("ZipFile:"), "indentation or inline code");
            if (!line.startsWith(" ")) {
                section = line.split(":", 2)[0];
                require(section.matches("[A-Za-z0-9]+") && line.contains(":") && sections.add(section), section);
                id = null;
            } else if (line.startsWith("  ") && !line.startsWith("   ")) {
                id = line.strip().split(":", 2)[0];
                require(id.matches("[A-Za-z0-9]+") && line.contains(":"), section);
                if (Set.of("Resources", "Parameters").contains(section)) require(ids.add(id), id);
                if ("Resources".equals(section)) resources.put(id, new StringBuilder());
            } else if ("Resources".equals(section)) {
                require(id != null, section);
                resources.get(id).append(line).append('\n');
            }
        }
        require(!resources.isEmpty(), "Resources");
        resources.forEach((key, body) -> {
            var type = Pattern.compile("(?m)^    Type: (\\S+)$").matcher(body);
            require(type.find() && TYPE.matcher(type.group(1)).matches(), key);
            boolean function = FUNCTION.equals(type.group(1));
            require(!type.find(), key);
            if (!function) return;
            var handler = Pattern.compile("(?m)^      Handler: (\\S+)$").matcher(body);
            require(body.indexOf("      Runtime: java21\n") >= 0 && handler.find() &&
                    HANDLER.matcher(handler.group(1)).matches() && !handler.find(), key);
            for (String field : List.of("Code:", "S3Bucket:", "S3Key:", "S3ObjectVersion:")) require(body.indexOf(field) >= 0, key);
        });
        var refs = Pattern.compile("!(?:Ref|GetAtt) ([a-zA-Z0-9:]+)").matcher(text);
        while (refs.find()) require(refs.group(1).startsWith("AWS::") || ids.contains(refs.group(1)), refs.group(1));
    }
    public static void main(String[] paths) throws Exception {
        require(paths.length > 0, "input");
        for (String arg : paths) {
            Path path = Path.of(arg);
            String text = Files.readString(path);
            try {
                if (text.stripLeading().startsWith("{")) json(text);
                else yaml(text);
                System.out.println("Checked " + path.getFileName());
            } catch (RuntimeException failure) {
                throw new IllegalArgumentException("Template check failed for " + path.getFileName(), failure);
            }
        }
    }
}
