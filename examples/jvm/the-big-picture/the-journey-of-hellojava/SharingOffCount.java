// @nondeterministic: The counts depend on the JDK build and operating system.
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.spi.ToolProvider;

/** Counts the classes a child JVM loads for Hello, with class data sharing on (default) and off. */
public class SharingOffCount {
    static long count(Path dir, String... flags) throws Exception {
        var cmd = new java.util.ArrayList<String>();
        cmd.add(Path.of(System.getProperty("java.home"), "bin", "java").toString());
        cmd.addAll(java.util.List.of(flags));
        cmd.addAll(java.util.List.of("-Xlog:class+load", "-cp", dir.toString(), "Hello"));
        Process p = new ProcessBuilder(cmd).start();
        long n = new String(p.getInputStream().readAllBytes()).lines().filter(l -> l.contains("[class,load]")).count();
        p.waitFor();
        return n;
    }

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("cds").toRealPath();
        Path src = dir.resolve("Hello.java");
        Files.writeString(src, "public class Hello { public static void main(String[] a) { System.out.println(\"Hello, Bookshelf!\"); } }");
        ToolProvider.findFirst("javac").orElseThrow().run(System.out, System.err, "-d", dir.toString(), src.toString());
        System.out.println("classes loaded, CDS on (default): " + count(dir));
        System.out.println("classes loaded, -Xshare:off     : " + count(dir, "-Xshare:off"));
        try (var files = Files.list(dir)) { files.forEach(f -> f.toFile().delete()); }
        Files.delete(dir);
    }
}
