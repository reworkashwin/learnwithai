// @nondeterministic: Compile ids and lock ids in the compilation log change between runs. The method name, eliminate_lock, and kind='NonEscObj' are the facts this lesson uses.
// @run-on: 21
// @javap
// @stdout-filter: LockPoint|eliminate_lock|inline_success|<method |<klass |<jvms |</task>|^900000$
public class LockPoint {
    static final String LOG = "/tmp/bj-jit-lock.log";

    static final class Point {
        int x;
        Point(int x) { this.x = x; }
        synchronized int bump() { x++; return x; }
    }

    static int local(int i) {
        Point p = new Point(i & 7);
        return p.bump();
    }

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {
            String java = ProcessHandle.current().info().command().orElseThrow();
            String cp = System.getProperty("java.class.path");
            System.out.println("LockPoint child -XX:+UnlockDiagnosticVMOptions -XX:-BackgroundCompilation -XX:+LogCompilation");
            int code = new ProcessBuilder(java,
                    "-XX:+UnlockDiagnosticVMOptions", "-XX:-BackgroundCompilation",
                    "-XX:+LogCompilation", "-XX:LogFile=" + LOG,
                    "-cp", cp, "LockPoint", "run").inheritIO().start().waitFor();
            if (code != 0) System.exit(code);
            printMarkedTasks(LOG, "method='LockPoint local", "eliminate_lock");
            return;
        }
        int s = 0;
        for (int i = 0; i < 200_000; i++) s += local(i);
        System.out.println(s);
    }

    static void printMarkedTasks(String path, String methodNeedle, String marker) throws Exception {
        var lines = java.nio.file.Files.readAllLines(java.nio.file.Path.of(path));
        boolean found = false;
        for (int i = 0; i < lines.size(); i++) {
            String header = lines.get(i);
            if (!header.startsWith("<task ") || !header.contains(methodNeedle)) continue;
            int end = i + 1;
            while (end < lines.size() && !lines.get(end).equals("</task>")) end++;
            boolean hit = false;
            for (int j = i; j < end; j++) if (lines.get(j).contains(marker)) hit = true;
            if (!hit) continue;
            found = true;
            System.out.println(header.trim());
            boolean inLock = false;
            for (int j = i + 1; j < end; j++) {
                String l = lines.get(j);
                if (l.contains("<eliminate_lock")) inLock = true;
                boolean keep = l.contains("inline_success") || l.contains("<klass ") || l.contains("<method ")
                        || l.contains("<eliminate_lock") || l.contains("</eliminate_lock")
                        || (inLock && l.contains("<jvms "));
                if (l.contains("</eliminate_lock")) inLock = false;
                if (keep) System.out.println(l.trim());
            }
            System.out.println("</task>");
        }
        if (!found) {
            System.out.println("NO MARKED TASK");
            System.exit(2);
        }
    }
}
