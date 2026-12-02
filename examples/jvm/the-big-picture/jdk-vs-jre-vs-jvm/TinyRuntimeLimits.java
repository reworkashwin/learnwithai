// @nondeterministic: Temporary paths and line numbers inside the JDK depend on the build.
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.spi.ToolProvider;
import java.util.stream.Stream;

/**
 * Builds the same java.base-only runtime as TinyRuntime, then runs two programs on it
 * that show what such a runtime gives up.
 */
public class TinyRuntimeLimits {

    static String run(Path java, Path dir, String cls) throws Exception {
        Process p = new ProcessBuilder(java.toString(), "-cp", dir.toString(), cls).redirectErrorStream(true).start();
        String out = new String(p.getInputStream().readAllBytes()).strip();
        return out + "\n(exit code " + p.waitFor() + ")";
    }

    public static void main(String[] args) throws Exception {
        Path work = Files.createTempDirectory("tiny-limits");
        // Uses java.sql, which is NOT in java.base.
        Files.writeString(work.resolve("Report.java"), """
                public class Report {
                    public static void main(String[] a) {
                        System.out.println("Bookshelf report starting");
                        System.out.println("database API: " + java.sql.Connection.class.getName());
                    }
                }""");
        // Fails inside a JDK method, so the stack trace contains JDK frames.
        Files.writeString(work.resolve("Parse.java"), """
                public class Parse {
                    public static void main(String[] a) {
                        Integer.parseInt("twelve");
                    }
                }""");
        ToolProvider.findFirst("javac").orElseThrow().run(System.out, System.err, "-d", work.toString(),
                work.resolve("Report.java").toString(), work.resolve("Parse.java").toString());

        Path runtime = work.resolve("runtime");
        ToolProvider.findFirst("jlink").orElseThrow().run(System.out, System.err,
                "--add-modules", "java.base", "--strip-debug", "--no-header-files", "--no-man-pages", "--output", runtime.toString());
        Path tinyJava = runtime.resolve("bin/java");
        Path fullJava = Path.of(System.getProperty("java.home"), "bin/java");

        System.out.println("== Report on the java.base-only runtime ==");
        System.out.println(run(tinyJava, work, "Report"));
        System.out.println();
        System.out.println("== Parse on the full JDK ==");
        System.out.println(run(fullJava, work, "Parse"));
        System.out.println();
        System.out.println("== Parse on the --strip-debug runtime ==");
        System.out.println(run(tinyJava, work, "Parse"));

        try (Stream<Path> all = Files.walk(work)) {
            all.sorted(Comparator.reverseOrder()).forEach(f -> f.toFile().delete());
        }
    }
}
