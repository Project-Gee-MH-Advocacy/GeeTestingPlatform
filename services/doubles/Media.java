import java.nio.charset.StandardCharsets;
import java.util.*;

/** Tiny ASCII-only PDF 1.4 fixture. Media files are text markers. */
final class Media {
    static final Map<String,String> SAMPLES = Map.of("note.txt", "Text marker", "desk.png", "image:desk",
            "reading.png", "image:reading", "signal.wav", "audio:wave", "signal.mp3", "audio:compressed",
            "pattern.mp4", "video:pattern", "dialogue.mp4", "video:voice:two speakers");
    static final Map<String,String> FIXTURES = new HashMap<>();
    static { SAMPLES.forEach((name, value) -> FIXTURES.put(SourceReview.digest(value), name)); }

    record Document(byte[] pdf, List<String> pageUIDs) {}
    record Turn(String speaker, double start, double end, String text) {}
    static boolean validSize(Object value) {
        return (value instanceof Integer || value instanceof Long) &&
                ((Number)value).longValue() > 0 && ((Number)value).longValue() <= 20_000_000_000L;
    }
    static String detect(String sample) {
        if (sample.isEmpty() || sample.indexOf(0) >= 0) throw new IllegalArgumentException();
        String head = sample.split(":", 2)[0];
        return Set.of("audio", "image", "video").contains(head) ? head : "text";
    }
    static String extract(String sample) {
        int mark = sample.indexOf(":voice:");
        return mark < 0 ? "" : sample.substring(mark + 7);
    }
    static List<Turn> turns(List<Map<String,String>> items) {
        return items.stream().map(item -> new Turn(item.get("label"), Double.parseDouble(item.get("start")),
                Double.parseDouble(item.get("end")), item.get("text"))).toList();
    }
    static String uid(String id, int seq, int page) { return id + "/" + seq + "/" + page; }

    static Document render(String data, String id, int seq, boolean draft) {
        detect(data);
        if (!StandardCharsets.US_ASCII.newEncoder().canEncode(data)) throw new IllegalArgumentException();
        var lines = data.lines().toList();
        var uids = new ArrayList<String>();
        var objects = new ArrayList<String>();
        var kids = new StringJoiner(" ");
        objects.add("<< /Type /Catalog /Pages 2 0 R >>");
        objects.add("");
        objects.add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
        for (int start = 0; start < lines.size(); start += 40) {
            StringBuilder stream = new StringBuilder("BT /F1 11 Tf 40 800 Td 16 TL\n");
            if (draft) stream.append("(DRAFT) Tj T*\n");
            else {
                String uid = uid(id, seq, uids.size() + 1);
                uids.add(uid);
                stream.append("(").append(uid).append(") Tj T*\n(DO NOT SHARE OR REDISTRIBUTE) Tj T*\n");
            }
            for (String line : lines.subList(start, Math.min(lines.size(), start + 40))) {
                String text = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)");
                stream.append("(").append(text).append(") Tj T*\n");
            }
            stream.append("ET\n");
            kids.add((objects.size() + 1) + " 0 R");
            objects.add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents "
                    + (objects.size() + 2) + " 0 R >>");
            objects.add("<< /Length " + stream.length() + " >>\nstream\n" + stream + "endstream");
        }
        objects.set(1, "<< /Type /Pages /Kids [" + kids + "] /Count " + ((objects.size() - 3) / 2) + " >>");
        var document = new StringBuilder("%PDF-1.4\n");
        var xref = new StringBuilder("xref\n0 " + (objects.size() + 1) + "\n0000000000 65535 f \n");
        for (int index = 0; index < objects.size(); index++) {
            xref.append(String.format(Locale.ROOT, "%010d 00000 n \n", document.length()));
            document.append(index + 1).append(" 0 obj\n").append(objects.get(index)).append("\nendobj\n");
        }
        int offset = document.length();
        document.append(xref).append("trailer\n<< /Size ").append(objects.size() + 1)
                .append(" /Root 1 0 R >>\nstartxref\n").append(offset).append("\n%%EOF\n");
        return new Document(document.toString().getBytes(StandardCharsets.US_ASCII), List.copyOf(uids));
    }
}
