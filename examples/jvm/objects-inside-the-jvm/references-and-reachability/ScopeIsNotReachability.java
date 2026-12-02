import java.lang.ref.Reference;
import java.lang.ref.WeakReference;

/** Can an object be collected while the variable that refers to it is still in scope? */
public class ScopeIsNotReachability {
    static class Book { final String title; Book(String t) { title = t; } }

    // Run with -XX:CompileCommand=dontinline,ScopeIsNotReachability::gcAndCheck: gcAndCheck stays a real call,
    // so noFence stays compiled while System.gc() runs inside that call. (If C2 inlined it, the never-taken
    // `if (gc)` branch would deoptimize noFence back to the interpreter right at the GC.)
    static boolean gcAndCheck(WeakReference<Book> probe, boolean gc) {
        if (gc) System.gc();
        return probe.refersTo(null);                          // true = the Book has been collected
    }

    static boolean noFence(boolean gc) {
        Book b = new Book("Dune");
        WeakReference<Book> probe = new WeakReference<>(b);
        return gcAndCheck(probe, gc);                         // b is still in scope here, but never used again
    }

    static boolean withFence(boolean gc) {
        Book b = new Book("Dune");
        WeakReference<Book> probe = new WeakReference<>(b);
        boolean collected = gcAndCheck(probe, gc);
        Reference.reachabilityFence(b);                       // "b must stay reachable until this point"
        return collected;
    }

    public static void main(String[] args) throws Exception {
        System.out.println("first call:         collected while b in scope? no fence " + noFence(true) + ", fence " + withFence(true));
        for (int i = 0; i < 100_000; i++) { noFence(false); withFence(false); }   // normally enough for the JIT to compile both methods
        System.out.println("after 100,000 calls: collected while b in scope? no fence " + noFence(true) + ", fence " + withFence(true));
        if (args.length == 0) {                               // the same program again, in a fresh JVM with the JIT turned off
            System.out.println("== java -Xint (interpreter only)");
            String java = ProcessHandle.current().info().command().orElseThrow();
            new ProcessBuilder(java, "-Xint", "-XX:CompileCommand=quiet", "-XX:CompileCommand=dontinline,ScopeIsNotReachability::gcAndCheck", "-cp", System.getProperty("java.class.path"), "ScopeIsNotReachability", "xint")
                    .inheritIO().start().waitFor();
        }
    }
}
// @run-on: 21
// @javap
// @jvm-flags: -XX:CompileCommand=quiet -XX:CompileCommand=dontinline,ScopeIsNotReachability::gcAndCheck
// @nondeterministic: whether the JIT has compiled noFence by the second line depends on timing; System.gc() is only a request
