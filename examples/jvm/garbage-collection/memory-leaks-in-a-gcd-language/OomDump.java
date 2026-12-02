// @jvm-flags: -Xmx32m -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/tmp/bookshelf-oom.hprof
// @nondeterministic: the dump's size and the time it took change between runs
import java.nio.file.*;
import java.util.*;

/** The safety net every production JVM should have: a heap dump written at the moment of the first OutOfMemoryError. */
public class OomDump {
    record AuditEntry(long requestId, byte[] body) {}
    static final List<AuditEntry> AUDIT = new ArrayList<>();      // "we'll trim it later" (nobody did)

    public static void main(String[] args) throws Exception {
        Path dump = Path.of("/tmp/bookshelf-oom.hprof");
        Files.deleteIfExists(dump);                               // the JVM won't overwrite an existing file
        try {
            for (long id = 0; ; id++) AUDIT.add(new AuditEntry(id, new byte[10_000]));
        } catch (OutOfMemoryError e) {
            int kept = AUDIT.size();
            AUDIT.clear();                                        // give the memory back so we can keep going
            System.out.println("Caught: " + e + " after " + kept + " audit entries");
        }
        System.out.printf("%s exists: %s, %.1f MB%n", dump, Files.exists(dump), Files.size(dump) / 1e6);
        Files.delete(dump);
    }
}
