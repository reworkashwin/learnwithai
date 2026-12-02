import jdk.internal.org.objectweb.asm.ClassWriter;
import jdk.internal.org.objectweb.asm.MethodVisitor;
import static jdk.internal.org.objectweb.asm.Opcodes.*;

/**
 * javac never produces invalid bytecode, so to see the verifier work we write class files by hand,
 * using the copy of the ASM bytecode library that ships inside JDK 21 (an internal API).
 */
public class ForgedBytecode {

    /** Builds class `name` with one method: static String title(), whose body is `body`. */
    static byte[] forge(String name, java.util.function.Consumer<MethodVisitor> body) {
        return forge(name, ClassWriter.COMPUTE_MAXS, body);
    }

    /** COMPUTE_MAXS: ASM computes max_stack/max_locals only. COMPUTE_FRAMES: also writes the StackMapTable. */
    static byte[] forge(String name, int asmFlags, java.util.function.Consumer<MethodVisitor> body) {
        ClassWriter cw = new ClassWriter(asmFlags);
        cw.visit(V21, ACC_PUBLIC, name, null, "java/lang/Object", null);
        MethodVisitor mv = cw.visitMethod(ACC_PUBLIC | ACC_STATIC, "title", "()Ljava/lang/String;", null, null);
        mv.visitCode();
        body.accept(mv);
        mv.visitMaxs(0, 0);
        mv.visitEnd();
        cw.visitEnd();
        return cw.toByteArray();
    }

    static void tryToRun(String name, byte[] bytes) {
        ClassLoader loader = new ClassLoader(ForgedBytecode.class.getClassLoader()) {
            @Override protected Class<?> findClass(String n) { return defineClass(n, bytes, 0, bytes.length); }
        };
        String step = "loadClass";                 // which call we are in, to report who threw
        try {
            Class<?> c = loader.loadClass(name);
            System.out.println(name + " loaded (verification hasn't happened yet)");
            step = "getMethod";
            java.lang.reflect.Method title = c.getMethod("title");
            step = "invoke";
            Object result = title.invoke(null);
            System.out.println(name + ".title() returned: " + result);
        } catch (Throwable t) {
            Throwable root = t instanceof java.lang.reflect.InvocationTargetException ? t.getCause() : t;
            System.out.println(name + " rejected: " + root.getClass().getName() + ", thrown by " + step);
            System.out.println("  " + root.getMessage().lines().limit(6).reduce((a, b) -> a + "\n  " + b).orElse(""));
        }
        System.out.println();
    }

    public static void main(String[] args) {
        // 1. Correct: push a String constant, return it.
        tryToRun("Honest", forge("Honest", mv -> {
            mv.visitLdcInsn("Dune");
            mv.visitInsn(ARETURN);
        }));
        // 2. Type confusion: push the int 412 and return it as if it were a String reference.
        tryToRun("IntAsString", forge("IntAsString", mv -> {
            mv.visitIntInsn(SIPUSH, 412);
            mv.visitInsn(ARETURN);
        }));
        // 3. Stack underflow: return a value that was never pushed.
        tryToRun("EmptyStack", forge("EmptyStack", mv -> {
            mv.visitInsn(ARETURN);
        }));
        // 4. Falling off the end: no return instruction at all.
        tryToRun("NoReturn", forge("NoReturn", mv -> {
            mv.visitLdcInsn("Dune");
            mv.visitInsn(POP);
        }));
        // 5. Correct code with a branch, but no StackMapTable describing the branch target...
        java.util.function.Consumer<MethodVisitor> branchy = mv -> {
            var otherwise = new jdk.internal.org.objectweb.asm.Label();
            mv.visitIntInsn(SIPUSH, 412);
            mv.visitIntInsn(SIPUSH, 300);
            mv.visitJumpInsn(IF_ICMPLE, otherwise);   // if 412 <= 300 jump
            mv.visitLdcInsn("long book");
            mv.visitInsn(ARETURN);
            mv.visitLabel(otherwise);
            mv.visitLdcInsn("short book");
            mv.visitInsn(ARETURN);
        };
        tryToRun("NoStackMap", forge("NoStackMap", branchy));
        // 6. ...and the same instructions with the StackMapTable that javac (or ASM) normally writes.
        tryToRun("WithStackMap", forge("WithStackMap", ClassWriter.COMPUTE_FRAMES, branchy));
    }
}
// @run-on: 21
// @javac-flags: --add-exports java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED
// @jvm-flags: --add-exports java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED
