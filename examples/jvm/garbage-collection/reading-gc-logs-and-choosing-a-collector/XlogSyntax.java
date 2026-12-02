import java.util.List;

/** The same tiny program (one System.gc()) under different -Xlog options: which lines are selected, and how they're decorated. */
public class XlogSyntax {
    public static void main(String[] args) throws Exception {
        if (args.length > 0) {                            // the child: one explicit full GC, nothing else
            System.gc();
            return;
        }
        System.out.println("-- 1. tag selection: how many lines does each option print?");
        for (String opt : new String[] {"-Xlog:gc", "-Xlog:gc+heap", "-Xlog:gc+heap*", "-Xlog:gc*", "-Xlog:gc*=debug"})
            System.out.printf("%-16s %3d lines%n", opt, run(opt).size());

        System.out.println("-- 2. decorators: the same message, decorated four ways");
        for (String opt : new String[] {"-Xlog:gc", "-Xlog:gc:stdout:uptimemillis,tid", "-Xlog:gc:stdout:pid,level,tags", "-Xlog:gc:stdout:none"}) {
            String line = run(opt).stream().filter(l -> l.contains("Pause Full")).findFirst().orElse("?");
            System.out.printf("%-34s %s%n", opt, line);
        }

        System.out.println("-- 3. a pre-JDK 9 flag on JDK 21");
        System.out.println(run("-XX:+PrintGCDetails").get(0));
    }

    static List<String> run(String xlog) throws Exception {
        String java = ProcessHandle.current().info().command().orElseThrow();
        Process p = new ProcessBuilder(java, "-XX:+UseG1GC", "-Xmx64m", xlog, "-cp", System.getProperty("java.class.path"), "XlogSyntax", "child")
                .redirectErrorStream(true).start();
        List<String> lines = new String(p.getInputStream().readAllBytes()).lines().toList();
        p.waitFor();
        return lines;
    }
}
// @run-on: 21
// @nondeterministic: uptimes, the process id, the thread id and the pause time differ between runs; the line counts are usually stable but can change if the JVM logs an extra event
