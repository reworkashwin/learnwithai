public class StackWalk {

    static void checkout(String isbn) { reserve(isbn, 1); }
    static void reserve(String isbn, int copies) { printFrames(); }

    static void printFrames() {
        // Each entry is one frame on the current thread's JVM stack, newest first.
        StackWalker.getInstance().forEach(f ->
            System.out.println("  frame: " + f.getMethodName() + "  (line " + f.getLineNumber() + ")"));
    }

    public static void main(String[] args) {
        System.out.println("inside reserve(), the stack holds:");
        checkout("978-0441013593");
    }
}
// @run-on: 21
