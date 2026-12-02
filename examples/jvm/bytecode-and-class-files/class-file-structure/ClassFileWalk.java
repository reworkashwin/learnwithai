import java.nio.file.*;
import javax.tools.ToolProvider;

/** Compiles Book.java with plain javac (and again with -g), then decodes the start of Book.class by hand. */
public class ClassFileWalk {

    static byte[] b;
    static int u1(int i) { return b[i] & 0xff; }
    static int u2(int i) { return (u1(i) << 8) | u1(i + 1); }
    static String hex(int from, int len) {
        var sb = new StringBuilder();
        for (int i = from; i < from + len; i++) sb.append(String.format("%02x ", u1(i)));
        return sb.toString().trim();
    }

    static byte[] compile(String... flags) throws Exception {
        Path out = Files.createTempDirectory("book");
        String[] args = new String[flags.length + 3];
        System.arraycopy(flags, 0, args, 0, flags.length);
        args[flags.length] = "-d"; args[flags.length + 1] = out.toString(); args[flags.length + 2] = "Book.java";
        ToolProvider.getSystemJavaCompiler().run(null, null, null, args);
        return Files.readAllBytes(out.resolve("Book.class"));
    }

    public static void main(String[] args) throws Exception {
        b = compile();                                         // javac Book.java
        System.out.println("Book.class: " + b.length + " bytes. First 10: " + hex(0, 10));
        System.out.println("constant_pool_count = " + u2(8) + "  (entries #1 to #" + (u2(8) - 1) + ")");
        int p = 10;                                            // the constant pool starts at byte 10
        for (int n = 1; n < u2(8); n++) {
            int tag = u1(p);
            int size = switch (tag) {
                case 1 -> 3 + u2(p + 1);                       // Utf8: tag, u2 length, bytes
                case 7, 8, 16, 19, 20 -> 3;                    // Class, String, MethodType, Module, Package
                case 15 -> 4;                                  // MethodHandle
                case 3, 4, 9, 10, 11, 12, 17, 18 -> 5;         // Integer, Float, refs, NameAndType, dynamic
                case 5, 6 -> 9;                                // Long, Double (and they use two slots)
                default -> throw new IllegalStateException("tag " + tag);
            };
            if (n <= 4) {
                String text = tag == 1 ? "  \"" + new String(b, p + 3, u2(p + 1)) + "\"" : "";
                System.out.printf("#%d at byte %3d: %-26s tag %2d%s%n", n, p, hex(p, Math.min(size, 6)) + (size > 6 ? " .." : ""), tag, text);
            }
            if (tag == 5 || tag == 6) n++;
            p += size;
        }
        System.out.println("constant pool = bytes 10 to " + (p - 1) + ": " + (p - 10) + " of " + b.length + " bytes");
        System.out.printf("next: access_flags = 0x%04x, this_class = #%d, super_class = #%d%n", u2(p), u2(p + 2), u2(p + 4));
        b = compile("-g");                                     // javac -g Book.java
        System.out.println("with -g: " + b.length + " bytes, constant_pool_count = " + u2(8));
    }
}
