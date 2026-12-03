// @run-on: 21
// @jvm-flags: -Xmx64m -XX:+UseG1GC
// @nondeterministic: Flag values HotSpot chooses, heap addresses, and jstat counters change between runs. The pid is shown as <pid>. jps lines for other processes are omitted.

import java.nio.file.Path;
import java.util.Set;

public class SameJdkTools {
    static final Set<String> HELP = Set.of(
            "VM.version", "VM.flags", "GC.heap_info",
            "JFR.start", "JFR.check", "JFR.dump", "JFR.stop", "JFR.view");
    static volatile byte[] kept;

    public static void main(String[] args) throws Exception {
        String pid = Long.toString(ProcessHandle.current().pid());
        Path bin = Path.of(System.getProperty("java.home"), "bin");
        kept = new byte[1024 * 1024];
        kept[0] = 1;

        run(bin, pid, true, "jcmd", pid, "help");
        run(bin, pid, false, "jcmd", pid, "help", "VM.version");
        run(bin, pid, false, "jcmd", pid, "help", "GC.heap_info");
        run(bin, pid, false, "jcmd", pid, "VM.version");
        run(bin, pid, false, "jcmd", pid, "VM.flags");
        run(bin, pid, false, "jcmd", pid, "GC.heap_info");
        run(bin, pid, false, "jps", "-l");
        run(bin, pid, false, "jstat", "-gc", pid);
        run(bin, pid, false, "jinfo", "-flags", pid);
    }

    static void run(Path bin, String pid, boolean helpList, String tool, String... args) throws Exception {
        String[] cmd = new String[args.length + 1];
        cmd[0] = bin.resolve(tool).toString();
        System.arraycopy(args, 0, cmd, 1, args.length);
        System.out.println(">> " + tool + " " + String.join(" ", args).replace(pid, "<pid>"));
        Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
        String out = new String(p.getInputStream().readAllBytes()).replace(pid, "<pid>");
        int code = p.waitFor();
        if (helpList) {
            out = out.lines().filter(HELP::contains).reduce("", (a, b) -> a + b + "\n");
        } else if (tool.equals("jps")) {
            out = out.lines()
                    .filter(l -> l.contains("SameJdkTools") || l.contains("sun.tools.jps.Jps"))
                    .reduce("", (a, b) -> a + b + "\n");
        }
        System.out.print(out.endsWith("\n") || out.isEmpty() ? out : out + "\n");
        if (code != 0) System.out.println(">> exit " + code);
    }
}
