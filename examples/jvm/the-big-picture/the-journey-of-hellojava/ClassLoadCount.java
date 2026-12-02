// @nondeterministic: The counts depend on the JDK build and operating system (on this machine they were identical across repeated runs).
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.spi.ToolProvider;

/**
 * Counts the classes HotSpot loads before Hello, without disturbing the measurement:
 * Hello runs in a separate JVM started with -Xlog:class+load, and this program only reads its log.
 */
public class ClassLoadCount {

    static List<String> classLoadLog(Path dir, String mainClass) throws Exception {
        String java = Path.of(System.getProperty("java.home"), "bin", "java").toString();
        Process p = new ProcessBuilder(java, "-Xlog:class+load", "-cp", dir.toString(), mainClass).start();
        List<String> lines = new String(p.getInputStream().readAllBytes()).lines().toList();
        p.waitFor();
        return lines;
    }

    static int indexOfClass(List<String> log, String name) {
        for (int i = 0; i < log.size(); i++)
            if (log.get(i).contains("[class,load] " + name + " source:")) return i;
        return -1;
    }

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("journey").toRealPath();
        Files.writeString(dir.resolve("Hello.java"),
                "public class Hello { public static void main(String[] a) { System.out.println(\"Hello, Bookshelf!\"); } }");
        Files.writeString(dir.resolve("Counting.java"),
                "public class Counting { public static void main(String[] a) { System.out.println(\"MXBean count: \" + "
                + "java.lang.management.ManagementFactory.getClassLoadingMXBean().getLoadedClassCount()); } }");
        ToolProvider.findFirst("javac").orElseThrow().run(System.out, System.err,
                "-d", dir.toString(), dir.resolve("Hello.java").toString(), dir.resolve("Counting.java").toString());

        // 1. Plain Hello: nothing in it asks how many classes are loaded.
        List<String> log = classLoadLog(dir, "Hello");
        int hello = indexOfClass(log, "Hello");
        List<String> classes = log.stream().filter(l -> l.contains("[class,load]")).toList();
        System.out.println("classes logged before Hello : " + hello);
        System.out.println("classes logged in total     : " + classes.size());
        System.out.println("  from the CDS archive      : " + classes.stream().filter(l -> l.contains("source: shared objects file")).count());
        System.out.println("  from lib/modules (jrt:/)  : " + classes.stream().filter(l -> l.contains("source: jrt:/")).count());
        System.out.println("Hello's own log line        : " + log.get(hello).replaceAll("^\\[[^\\]]*\\]", "").replace(dir.toString(), "<dir>"));
        System.out.println("Hello printed               : " + log.stream().filter(l -> !l.startsWith("[")).findFirst().orElse("?"));

        // 2. A main that asks the JVM for the count, through the java.management MXBean.
        List<String> log2 = classLoadLog(dir, "Counting");
        int counting = indexOfClass(log2, "Counting");
        System.out.println("classes logged before Counting: " + counting);
        System.out.println("Counting printed              : " + log2.stream().filter(l -> !l.startsWith("[")).findFirst().orElse("?"));
        System.out.println("classes logged after Counting : " + (log2.stream().filter(l -> l.contains("[class,load]")).count() - counting - 1));

        try (var files = Files.list(dir)) { files.forEach(f -> f.toFile().delete()); }
        Files.delete(dir);
    }
}
