import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.StringJoiner;
import java.util.regex.Pattern;

/** Strict JSON for local fictional reports. Errors do not include submitted values. */
final class Json {
    private static final Pattern NUMBER = Pattern.compile("-?(?:[1-9][0-9]*|0)(?:\\.[0-9]+)?(?:[eE][+-]?[0-9]+)?");
    private final String source;
    private int offset;

    private Json(String source) { this.source = source; }

    private static void check(boolean ok) {
        if (!ok) throw new IllegalArgumentException("Invalid fixture JSON");
    }

    static Object parse(String source) {
        Json reader = new Json(source);
        Object result = reader.read(0);
        reader.whitespace();
        check(reader.offset == source.length());
        return result;
    }

    private void whitespace() {
        while (offset < source.length() && " \n\r\t".indexOf(source.charAt(offset)) != -1) offset++;
    }

    private boolean consume(String token) {
        if (!source.startsWith(token, offset)) return false;
        offset += token.length();
        return true;
    }

    private Object read(int depth) {
        check(depth <= 64);
        whitespace();
        if (consume("null")) return null;
        if (consume("true")) return true;
        if (consume("false")) return false;
        if (consume("\"")) return string();
        if (consume("[")) {
            var items = new ArrayList<>();
            whitespace();
            if (!consume("]")) {
                do {
                    items.add(read(depth + 1));
                    whitespace();
                } while (consume(","));
                check(consume("]"));
            }
            return items;
        }
        if (consume("{")) {
            var fields = new LinkedHashMap<String, Object>();
            whitespace();
            if (!consume("}")) {
                do {
                    whitespace();
                    check(consume("\""));
                    String name = string();
                    whitespace();
                    check(!fields.containsKey(name) && consume(":"));
                    fields.put(name, read(depth + 1));
                    whitespace();
                } while (consume(","));
                check(consume("}"));
            }
            return fields;
        }
        var number = NUMBER.matcher(source).region(offset, source.length());
        check(number.lookingAt() && number.end() - offset <= 100);
        offset = number.end();
        String token = number.group();
        if (token.matches("-?[0-9]+")) {
            try {
                long value = Long.parseLong(token);
                if (value >= Integer.MIN_VALUE && value <= Integer.MAX_VALUE) return (int) value;
                return value;
            } catch (NumberFormatException tooLarge) {
                throw new IllegalArgumentException("Invalid integer");
            }
        }
        double value = Double.parseDouble(token);
        check(Double.isFinite(value));
        return value;
    }

    private String string() {
        var output = new StringBuilder();
        while (!consume("\"")) {
            check(offset < source.length());
            char c = source.charAt(offset++);
            check(c >= ' ');
            if (c == '\\') {
                check(offset < source.length());
                char escape = source.charAt(offset++);
                if (escape == 'u') {
                    check(offset + 4 <= source.length());
                    String hex = source.substring(offset, offset + 4);
                    check(hex.matches("[a-fA-F0-9]{4}"));
                    c = (char) Integer.parseInt(hex, 16);
                    offset += 4;
                } else {
                    int i = "\"\\/bfnrt".indexOf(escape);
                    check(i >= 0);
                    c = "\"\\/\b\f\n\r\t".charAt(i);
                }
            }
            output.append(c);
        }
        check(output.codePoints().noneMatch(cp -> cp >= 0xd800 && cp <= 0xdfff));
        return output.toString();
    }

    static String stringify(Object value) {
        if (value == null || value instanceof Boolean) return String.valueOf(value);
        if (value instanceof Number count) {
            check(NUMBER.matcher(count.toString()).matches());
            return count.toString();
        }
        if (value instanceof String text) {
            var output = new StringBuilder("\"");
            for (int i = 0; i < text.length(); i++) {
                char c = text.charAt(i);
                if (c == '"' || c == '\\') output.append('\\').append(c);
                else if (c < ' ') output.append(String.format("\\u%04x", (int) c));
                else output.append(c);
            }
            return output.append('"').toString();
        }
        if (value instanceof Collection<?> items) {
            var contents = new StringJoiner(",", "[", "]");
            for (Object item : items) contents.add(stringify(item));
            return contents.toString();
        }
        if (value instanceof Map<?, ?> fields) {
            var contents = new StringJoiner(",", "{", "}");
            fields.forEach((key, item) -> {
                check(key instanceof String);
                contents.add(stringify(key) + ":" + stringify(item));
            });
            return contents.toString();
        }
        throw new IllegalArgumentException("Invalid JSON value");
    }
}
