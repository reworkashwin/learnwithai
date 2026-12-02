import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.file.Files;
import java.nio.file.Path;

/** Runs the same recursion in fresh JVMs with different -Xss stack sizes and reports how deep it got. */
public class StackSize {

    public static class Deep {
        static int depth;
        static void down(long a, long b) { depth++; down(a + 1, b + 1); }   // two long parameters: a bigger frame
        public static void main(String[] args) {
            try { down(0, 0); } catch (StackOverflowError e) { System.out.println(depth); }
        }
    }

    public static void main(String[] args) throws Exception {
        String java = Path.of(System.getProperty("java.home"), "bin", "java").toString();
        String cp = System.getProperty("java.class.path");
        for (String xss : new String[] { "-Xss256k", "-Xss1m", "-Xss4m" }) {
            Process p = new ProcessBuilder(java, xss, "-Xint", "-cp", cp, "StackSize$Deep").start();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
                System.out.printf("%-9s -> recursion depth %s%n", xss, r.readLine());
            }
            p.waitFor();
        }
    }
}
// @run-on: 21
// @nondeterministic: the exact depth depends on the JVM build and on how much of the stack is already used; the larger the stack, the deeper the recursion
