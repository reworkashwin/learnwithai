import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.spi.ToolProvider;

/** Runs the real javac (JDK 21) with -Xlint:this-escape on a small public class and prints its warnings. */
public class ThisEscapeLint {

    static final String SOURCE = """
            package shop;

            import java.util.List;

            public class Subscriber {
                public Subscriber(List<Subscriber> registry) {
                    registry.add(this);
                }

                public String describe() { return "a subscriber"; }
            }
            """;

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("lint");
        Path file = Files.createDirectories(dir.resolve("shop")).resolve("Subscriber.java");
        Files.writeString(file, SOURCE);
        StringWriter out = new StringWriter();
        ToolProvider javac = ToolProvider.findFirst("javac").orElseThrow();
        int exit = javac.run(new PrintWriter(out), new PrintWriter(out),
                "-Xlint:this-escape", "-d", dir.resolve("classes").toString(), file.toString());
        System.out.print(out.toString().replace(dir + "/", ""));
        System.out.println("javac exit code: " + exit);
    }
}
