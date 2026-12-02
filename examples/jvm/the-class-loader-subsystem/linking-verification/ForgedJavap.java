import java.nio.file.Files;
import java.nio.file.Path;
import java.util.spi.ToolProvider;
import jdk.internal.org.objectweb.asm.ClassWriter;
import jdk.internal.org.objectweb.asm.Label;
import jdk.internal.org.objectweb.asm.MethodVisitor;
import static jdk.internal.org.objectweb.asm.Opcodes.*;

/**
 * Writes the two branchy classes from ForgedBytecode (NoStackMap, WithStackMap) to disk and
 * runs the real javap on them, so you can see their offsets and the StackMapTable javac/ASM writes.
 */
public class ForgedJavap {

    static byte[] forge(String name, int asmFlags) {
        ClassWriter cw = new ClassWriter(asmFlags);
        cw.visit(V21, ACC_PUBLIC, name, null, "java/lang/Object", null);
        MethodVisitor mv = cw.visitMethod(ACC_PUBLIC | ACC_STATIC, "title", "()Ljava/lang/String;", null, null);
        mv.visitCode();
        Label otherwise = new Label();
        mv.visitIntInsn(SIPUSH, 412);
        mv.visitIntInsn(SIPUSH, 300);
        mv.visitJumpInsn(IF_ICMPLE, otherwise);   // if 412 <= 300 jump
        mv.visitLdcInsn("long book");
        mv.visitInsn(ARETURN);
        mv.visitLabel(otherwise);
        mv.visitLdcInsn("short book");
        mv.visitInsn(ARETURN);
        mv.visitMaxs(0, 0);
        mv.visitEnd();
        cw.visitEnd();
        return cw.toByteArray();
    }

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("forged");
        ToolProvider javap = ToolProvider.findFirst("javap").orElseThrow();
        for (var c : new Object[][] { { "NoStackMap", ClassWriter.COMPUTE_MAXS }, { "WithStackMap", ClassWriter.COMPUTE_FRAMES } }) {
            Path file = dir.resolve(c[0] + ".class");
            Files.write(file, forge((String) c[0], (Integer) c[1]));
            var out = new java.io.StringWriter();
            javap.run(new java.io.PrintWriter(out), new java.io.PrintWriter(System.err), "-c", "-v", file.toString());
            // Print only the method (from its header to the end of its attributes).
            String text = out.toString();
            String method = text.substring(text.indexOf("  public static java.lang.String title();"), text.lastIndexOf("}"));
            System.out.println("=== javap -c -v " + c[0]);
            System.out.print(method);
            Files.delete(file);
        }
        Files.delete(dir);
    }
}
// @run-on: 21
// @javac-flags: --add-exports java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED
// @jvm-flags: --add-exports java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED
