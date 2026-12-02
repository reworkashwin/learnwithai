// @javac-flags: -g
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.function.Supplier;

/** Prints the stack as seen from inside a lambda body: once by default, once with -XX:+ShowHiddenFrames. */
public class LambdaTrace {

    public static void main(String[] args) throws Exception {
        if (args.length > 0) {                        // child process: just print the trace
            printTrace();
            return;
        }
        System.out.println("Default (java LambdaTrace):");
        child();
        System.out.println("With -XX:+ShowHiddenFrames:");
        child("-XX:+UnlockDiagnosticVMOptions", "-XX:+ShowHiddenFrames");
    }

    static void printTrace() {
        Supplier<String> s = () -> {
            for (StackTraceElement e : new Throwable().getStackTrace())
                System.out.println("  at " + (e.getClassName() + "." + e.getMethodName()).replaceAll("0x[0-9a-f]+", "0x…"));
            return "done";
        };
        s.get();
    }

    static void child(String... flags) throws Exception {
        var cmd = new java.util.ArrayList<String>();
        cmd.add(System.getProperty("java.home") + "/bin/java");
        cmd.addAll(java.util.List.of(flags));
        cmd.addAll(java.util.List.of("-cp", System.getProperty("java.class.path"), "LambdaTrace", "child"));
        Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
        try (var r = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
            r.lines().forEach(System.out::println);
        }
        p.waitFor();
    }
}
