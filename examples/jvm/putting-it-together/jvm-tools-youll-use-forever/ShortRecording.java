// @run-on: 21
// @jvm-flags: -Xmx32m -Xms32m -XX:+UseG1GC
// @nondeterministic: Recording times, thread ids, heap sizes, and how many GC events were recorded change between runs. The file path is shown as <recording> and the pid as <pid>.

import java.nio.file.Files;
import java.nio.file.Path;

public class ShortRecording {
    public static void main(String[] args) throws Exception {
        String pid = Long.toString(ProcessHandle.current().pid());
        Path bin = Path.of(System.getProperty("java.home"), "bin");
        Path file = Files.createTempFile("bookshelf-jfr-", ".jfr");
        try {
            run(bin, pid, file, "jcmd", pid, "JFR.start", "name=shelf", "filename=" + file);
            int sink = 0;
            for (int i = 0; i < 20; i++) {
                byte[] slip = new byte[1024 * 1024];
                sink += slip[0];
            }
            System.out.println(">> slips " + sink);
            run(bin, pid, file, "jcmd", pid, "JFR.check", "name=shelf");
            run(bin, pid, file, "jcmd", pid, "JFR.stop", "name=shelf", "filename=" + file);
            run(bin, pid, file, "jfr", "print", "--events", "jdk.JVMInformation,jdk.GarbageCollection", file.toString());
        } finally {
            Files.deleteIfExists(file);
        }
    }

    static void run(Path bin, String pid, Path file, String tool, String... args) throws Exception {
        String[] cmd = new String[args.length + 1];
        cmd[0] = bin.resolve(tool).toString();
        System.arraycopy(args, 0, cmd, 1, args.length);
        String shown = String.join(" ", args).replace(pid, "<pid>").replace(file.toString(), "<recording>");
        System.out.println(">> " + tool + " " + shown);
        Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
        String out = new String(p.getInputStream().readAllBytes());
        out = out.replace(pid, "<pid>").replace(file.toString(), "<recording>");
        int code = p.waitFor();
        System.out.print(out.endsWith("\n") || out.isEmpty() ? out : out + "\n");
        if (code != 0) System.out.println(">> exit " + code);
    }
}
