import jdk.internal.org.objectweb.asm.ClassWriter;
import jdk.internal.org.objectweb.asm.MethodVisitor;
import java.util.function.Consumer;
import static jdk.internal.org.objectweb.asm.Opcodes.*;

/**
 * javac always emits new / dup / invokespecial <init>. To see what the verifier does when bytecode breaks
 * the rules, we write class files by hand with the copy of ASM inside JDK 21 (an internal API).
 */
public class UninitializedObject {

    /** A class with one method: static Object make(), whose body is `body`. */
    static byte[] forge(String name, Consumer<MethodVisitor> body) {
        ClassWriter cw = new ClassWriter(ClassWriter.COMPUTE_FRAMES);
        cw.visit(V21, ACC_PUBLIC, name, null, "java/lang/Object", null);
        MethodVisitor mv = cw.visitMethod(ACC_PUBLIC | ACC_STATIC, "make", "()Ljava/lang/Object;", null, null);
        mv.visitCode();
        body.accept(mv);
        mv.visitMaxs(0, 0);
        mv.visitEnd();
        cw.visitEnd();
        return cw.toByteArray();
    }

    /** A class whose constructor returns without calling any superclass constructor. */
    static byte[] forgeLazyConstructor(String name) {
        ClassWriter cw = new ClassWriter(ClassWriter.COMPUTE_FRAMES);
        cw.visit(V21, ACC_PUBLIC, name, null, "java/lang/Object", null);
        MethodVisitor init = cw.visitMethod(ACC_PUBLIC, "<init>", "()V", null, null);
        init.visitCode();
        init.visitInsn(RETURN);                          // no aload_0 / invokespecial Object.<init>
        init.visitMaxs(0, 0);
        init.visitEnd();
        MethodVisitor mv = cw.visitMethod(ACC_PUBLIC | ACC_STATIC, "make", "()Ljava/lang/Object;", null, null);
        mv.visitCode();
        mv.visitTypeInsn(NEW, name);
        mv.visitInsn(DUP);
        mv.visitMethodInsn(INVOKESPECIAL, name, "<init>", "()V", false);
        mv.visitInsn(ARETURN);
        mv.visitMaxs(0, 0);
        mv.visitEnd();
        cw.visitEnd();
        return cw.toByteArray();
    }

    static void tryToRun(String name, byte[] bytes) {
        ClassLoader loader = new ClassLoader(UninitializedObject.class.getClassLoader()) {
            @Override protected Class<?> findClass(String n) { return defineClass(n, bytes, 0, bytes.length); }
        };
        try {
            Object result = loader.loadClass(name).getMethod("make").invoke(null);
            System.out.println(name + ": make() returned a " + result.getClass().getName());
        } catch (Throwable t) {
            Throwable root = t instanceof java.lang.reflect.InvocationTargetException ? t.getCause() : t;
            System.out.println(name + " rejected: " + root.getClass().getName());
            System.out.println("  " + root.getMessage().lines().limit(6).reduce((a, b) -> a + "\n  " + b).orElse(""));
        }
        System.out.println();
    }

    public static void main(String[] args) {
        // 1. What javac emits for `return new StringBuilder();`
        tryToRun("Proper", forge("Proper", mv -> {
            mv.visitTypeInsn(NEW, "java/lang/StringBuilder");
            mv.visitInsn(DUP);
            mv.visitMethodInsn(INVOKESPECIAL, "java/lang/StringBuilder", "<init>", "()V", false);
            mv.visitInsn(ARETURN);
        }));
        // 2. Use the object before its constructor ran: call toString() on the result of `new`.
        tryToRun("UseBeforeInit", forge("UseBeforeInit", mv -> {
            mv.visitTypeInsn(NEW, "java/lang/StringBuilder");
            mv.visitInsn(DUP);
            mv.visitMethodInsn(INVOKEVIRTUAL, "java/lang/StringBuilder", "toString", "()Ljava/lang/String;", false);
            mv.visitInsn(ARETURN);
        }));
        // 3. Return the object without ever calling its constructor.
        tryToRun("NeverInitialized", forge("NeverInitialized", mv -> {
            mv.visitTypeInsn(NEW, "java/lang/StringBuilder");
            mv.visitInsn(ARETURN);
        }));
        // 4. A constructor that never calls super(): the chain to Object.<init> is broken.
        tryToRun("LazyConstructor", forgeLazyConstructor("LazyConstructor"));
        // 5. Allocate one class but run only its superclass's constructor (what deserialization needs).
        tryToRun("WrongInit", forge("WrongInit", mv -> {
            mv.visitTypeInsn(NEW, "java/lang/Exception");
            mv.visitInsn(DUP);
            mv.visitMethodInsn(INVOKESPECIAL, "java/lang/Throwable", "<init>", "()V", false);
            mv.visitInsn(ARETURN);
        }));
    }
}
// @run-on: 21
// @javac-flags: --add-exports java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED
// @jvm-flags: --add-exports java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED
