// @nondeterministic: The counts depend on the JDK build and operating system.
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

/** Runs Hello.java in source-file mode in a child JVM with -Xlog:class+load, and reads the log. */
public class SourceModeCount {
    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("source-mode").toRealPath();
        Path src = dir.resolve("Hello.java");
        Files.writeString(src, "public class Hello { public static void main(String[] a) {"
                + " System.out.println(\"Hello's loader: \" + Hello.class.getClassLoader().getName()); } }");
        String java = Path.of(System.getProperty("java.home"), "bin", "java").toString();
        Process p = new ProcessBuilder(java, "-Xlog:class+load", src.toString()).start();
        List<String> log = new String(p.getInputStream().readAllBytes()).lines().toList();
        p.waitFor();

        int hello = 0, compiler = 0;
        while (!log.get(hello).contains("[class,load] Hello source:")) hello++;
        for (String l : log.subList(0, hello)) if (l.contains("source: jrt:/jdk.compiler")) compiler++;
        System.out.println("classes logged before Hello   : " + hello);
        System.out.println("  of them from jdk.compiler   : " + compiler);
        System.out.println("Hello printed                 : " + log.stream().filter(l -> !l.startsWith("[")).findFirst().orElse("?"));
        Files.delete(src);
        Files.delete(dir);
    }
}
