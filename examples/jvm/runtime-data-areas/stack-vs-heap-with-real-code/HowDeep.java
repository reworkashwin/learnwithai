// @nondeterministic: The depth depends on the thread's stack size (-Xss), the size of each frame, and whether the JIT has compiled the method yet. It changes between JVMs, machines and even runs.
public class HowDeep {

    static int depth = 0;

    static void dive() {
        depth++;
        dive();             // no base case: every call pushes another frame
    }

    public static void main(String[] args) {
        try {
            dive();
        } catch (StackOverflowError e) {
            System.out.println("StackOverflowError after " + depth + " nested calls");
        }
    }
}
