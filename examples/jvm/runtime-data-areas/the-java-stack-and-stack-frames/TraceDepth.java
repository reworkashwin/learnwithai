/** Same endless recursion as Overflow, but with a different cap on how many frames a stack trace records. */
public class TraceDepth {

    static void countShelves() { countShelves(); }

    public static void main(String[] args) {
        try {
            countShelves();
        } catch (StackOverflowError e) {
            System.out.println("frames recorded in the stack trace: " + e.getStackTrace().length);
        }
    }
}
// @run-on: 21
// @jvm-flags: -XX:MaxJavaStackTraceDepth=50
