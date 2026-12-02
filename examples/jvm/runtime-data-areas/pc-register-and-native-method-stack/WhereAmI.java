public class WhereAmI {

    // Asks the JVM: for every frame on this thread's stack, which bytecode instruction is it at?
    static void report() {
        StackWalker.getInstance().forEach(frame ->
                System.out.println("    " + frame.getMethodName()
                        + ": bytecode index " + frame.getByteCodeIndex()
                        + ", line " + frame.getLineNumber()));
    }

    static void shelve(String title) {
        int copies = title.length();
        report();
    }

    public static void main(String[] args) {
        System.out.println("called from shelve:");
        shelve("Dune");
        System.out.println("called from main:");
        report();
    }
}
// @run-on: 21
// @javap
