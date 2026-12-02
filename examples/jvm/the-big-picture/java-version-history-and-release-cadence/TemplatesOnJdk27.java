// @run-on: 27
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.spi.ToolProvider;

/** Runs on JDK 27 and asks JDK 27's own javac to compile the String Templates code that worked on JDK 21. */
public class TemplatesOnJdk27 {
    public static void main(String[] args) throws Exception {
        System.out.println("running on JDK " + Runtime.version());
        Path dir = Files.createTempDirectory("templates").toRealPath();
        Path src = dir.resolve("PreviewTemplates.java");
        Files.writeString(src, """
                public class PreviewTemplates {
                    public static void main(String[] args) {
                        String title = "Dune";
                        int pages = 412;
                        System.out.println(STR."\\{title} has \\{pages} pages");
                    }
                }
                """);
        var err = new java.io.StringWriter();
        int rc = ToolProvider.findFirst("javac").orElseThrow().run(new java.io.PrintWriter(System.out), new java.io.PrintWriter(err, true),
                "--enable-preview", "--release", String.valueOf(Runtime.version().feature()), "-d", dir.toString(), src.toString());
        System.out.print(err.toString().replace(dir + "/", ""));
        System.out.println("javac exit code: " + rc);
        try (var files = Files.walk(dir)) { files.sorted(java.util.Comparator.reverseOrder()).forEach(f -> f.toFile().delete()); }
    }
}
