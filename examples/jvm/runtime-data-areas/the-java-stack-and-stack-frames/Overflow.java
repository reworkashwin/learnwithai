public class Overflow {

    static int depth = 0;

    static void countShelves() {
        depth++;
        countShelves();           // recursion with no base case: every call pushes another frame
    }

    public static void main(String[] args) {
        try {
            countShelves();
        } catch (StackOverflowError e) {
            System.out.println("StackOverflowError after more than 1,000 frames? " + (depth > 1_000));
            StackTraceElement[] trace = e.getStackTrace();
            System.out.println("frames recorded in the stack trace: " + trace.length);
            System.out.println("top frame:    " + trace[0]);
            System.out.println("bottom frame: " + trace[trace.length - 1]);
            System.out.println("and main still runs normally afterwards.");
        }
    }
}
// @run-on: 21
