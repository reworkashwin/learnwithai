import java.net.URLClassLoader;
import java.nio.file.*;
import javax.tools.ToolProvider;

/** Replays the Layer 1 incident: change a constant, recompile only the library, run the old order service. */
public class StaleConstant {

    static final String BOOK = "public class Book { public static final int MAX_PAGES = %d; }";
    static final String ORDERS = """
        public class Orders {
            public static int limit() { return Book.MAX_PAGES; }
        }""";

    static void compile(Path dir, String... files) {
        String[] args = new String[files.length + 2];
        args[0] = "-d"; args[1] = dir.toString();
        for (int i = 0; i < files.length; i++) args[i + 2] = dir.resolve(files[i]).toString();
        ToolProvider.getSystemJavaCompiler().run(null, null, null, args);
    }

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("stale");
        Files.writeString(dir.resolve("Book.java"), BOOK.formatted(5000));
        Files.writeString(dir.resolve("Orders.java"), ORDERS);
        compile(dir, "Book.java", "Orders.java");          // version 1: both compiled together

        Files.writeString(dir.resolve("Book.java"), BOOK.formatted(8000));
        compile(dir, "Book.java");                         // version 2: only the library is rebuilt

        try (var loader = new URLClassLoader(new java.net.URL[] { dir.toUri().toURL() }, ClassLoader.getPlatformClassLoader())) {
            int inBook = loader.loadClass("Book").getField("MAX_PAGES").getInt(null);
            int inOrders = (int) loader.loadClass("Orders").getMethod("limit").invoke(null);
            System.out.println("Book.MAX_PAGES read from the new Book.class: " + inBook);
            System.out.println("Orders.limit() from the old Orders.class:   " + inOrders);
        }
    }
}
