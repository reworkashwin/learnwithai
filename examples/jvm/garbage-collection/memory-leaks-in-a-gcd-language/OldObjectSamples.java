// @run-on: 21
// @jvm-flags: -Xmx128m
// @nondeterministic: JFR samples allocations, so which objects are sampled (and how many) changes between runs
import java.nio.file.*;
import java.util.*;
import jdk.jfr.Recording;
import jdk.jfr.consumer.*;

/** JFR's leak detector: jdk.OldObjectSample remembers sampled allocations that are still alive, with their path to a GC root. */
public class OldObjectSamples {
    record Notification(String user, byte[] payload) {}
    static final List<Notification> OUTBOX = new ArrayList<>();      // the leak: sent notifications are never removed

    static void sendNotifications() {
        for (int i = 0; i < 50_000; i++) {
            OUTBOX.add(new Notification("user-" + i, new byte[500]));
            var scratch = new StringBuilder("rendering ").append(i);  // short-lived: garbage right away
            if (scratch.isEmpty()) throw new AssertionError();
        }
    }

    public static void main(String[] args) throws Exception {
        Path file = Files.createTempFile("leak", ".jfr");
        try (Recording r = new Recording()) {
            r.enable("jdk.OldObjectSample").with("cutoff", "infinity").withStackTrace();  // cutoff > 0: compute paths to GC roots
            r.start();
            sendNotifications();
            r.stop();                                                  // the samples (and their paths) are written when the recording ends
            r.dump(file);
        }
        List<RecordedEvent> samples = RecordingFile.readAllEvents(file);
        Files.delete(file);
        Map<String, Integer> byType = new TreeMap<>();
        RecordedEvent example = null;
        for (RecordedEvent e : samples) {
            RecordedObject obj = e.getValue("object");
            String type = name(obj);
            byType.merge(type, 1, Integer::sum);
            if (example == null && type.equals("byte[]") && e.getValue("root") != null) example = e;
        }
        System.out.println("Live sampled objects by type: " + byType);
        System.out.println("One sample, from the object back towards its GC root:");
        for (RecordedObject o = example.getValue("object"); o != null; ) {
            RecordedObject referrer = o.getValue("referrer");
            System.out.println("  " + name(o)
                    + (referrer == null ? "" : "   <- " + describe(referrer)));
            o = referrer == null ? null : referrer.getValue("object");
        }
        RecordedObject root = example.getValue("root");
        System.out.println("  GC root: " + root.getValue("system") + " / " + root.getValue("type") + " / " + root.getValue("description"));
        RecordedStackTrace stack = example.getStackTrace();
        System.out.println("Allocated at: " + stack.getFrames().get(0).getMethod().getType().getName() + "." + stack.getFrames().get(0).getMethod().getName()
                + " line " + stack.getFrames().get(0).getLineNumber());
    }

    static String name(RecordedObject oldObject) {
        String n = ((RecordedClass) oldObject.getValue("type")).getName();
        return n.equals("[B") ? "byte[]" : n.startsWith("[L") ? n.substring(2, n.length() - 1) + "[]" : n;
    }

    static String describe(RecordedObject ref) {
        RecordedObject array = ref.getValue("array"), field = ref.getValue("field");
        if (array != null) return "element [" + array.getValue("index") + "] of an array of " + array.getValue("size");
        if (field != null) return "field " + field.getValue("name");
        return "skipped " + ref.getValue("skip") + " objects";
    }
}
