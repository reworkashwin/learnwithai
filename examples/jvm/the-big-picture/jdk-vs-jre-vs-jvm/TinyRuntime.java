// @nondeterministic: Sizes depend on the JDK build and the operating system.
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Comparator;
import java.util.spi.ToolProvider;
import java.util.stream.Stream;

/**
 * Uses the JDK's own tools to build a minimal Java runtime (a "JRE" containing only
 * java.base) and runs a program on it.
 */
public class TinyRuntime {

    static long sizeMb(Path dir) throws Exception {
        try (Stream<Path> files = Files.walk(dir)) {
            return files.filter(Files::isRegularFile).mapToLong(p -> p.toFile().length()).sum() / (1024 * 1024);
        }
    }

    public static void main(String[] args) throws Exception {
        Path work = Files.createTempDirectory("tiny-runtime");
        Path src = work.resolve("Hello.java");
        Files.writeString(src, "public class Hello { public static void main(String[] a) { System.out.println(\"Hello from a runtime with only java.base\"); } }");

        // 1. Compile with javac (a JDK tool)
        ToolProvider.findFirst("javac").orElseThrow().run(System.out, System.err, "-d", work.toString(), src.toString());

        // 2. Build a custom runtime with jlink (another JDK tool), containing only the java.base module
        Path runtime = work.resolve("runtime");
        int rc = ToolProvider.findFirst("jlink").orElseThrow().run(System.out, System.err,
                "--add-modules", "java.base", "--strip-debug", "--no-header-files", "--no-man-pages", "--output", runtime.toString());
        System.out.println("jlink exit code        : " + rc);

        // 3. Run the program with the new runtime's own java launcher
        Path java = runtime.resolve("bin/java");
        Process p = new ProcessBuilder(java.toString(), "-cp", work.toString(), "Hello").redirectErrorStream(true).start();
        System.out.println("program output         : " + new String(p.getInputStream().readAllBytes()).strip());
        Process mods = new ProcessBuilder(java.toString(), "--list-modules").redirectErrorStream(true).start();
        System.out.println("modules in the runtime : " + new String(mods.getInputStream().readAllBytes()).strip());
        System.out.println("tools in runtime/bin   : " + String.join(", ", runtime.resolve("bin").toFile().list()));
        String[] server = runtime.resolve("lib/server").toFile().list();
        Arrays.sort(server);
        System.out.println("runtime/lib/server     : " + String.join(", ", server));
        Path jdk = Path.of(System.getProperty("java.home"));
        System.out.println("lib/modules (JDK)      : ~" + Files.size(jdk.resolve("lib/modules")) / (1024 * 1024) + " MB");
        System.out.println("lib/modules (runtime)  : ~" + Files.size(runtime.resolve("lib/modules")) / (1024 * 1024) + " MB");

        System.out.println("full JDK size          : ~" + sizeMb(Path.of(System.getProperty("java.home"))) + " MB");
        System.out.println("tiny runtime size      : ~" + sizeMb(runtime) + " MB");

        try (Stream<Path> all = Files.walk(work)) {
            all.sorted(Comparator.reverseOrder()).forEach(f -> f.toFile().delete());
        }
    }
}
