// @jvm-flags: -Xmx64m -XX:-UseCompressedClassPointers
public class MaxLengthNoCompressedClassPointers {
    interface Allocation { Object run(); }

    static void attempt(String label, Allocation a) {
        try {
            a.run();
            System.out.println(label + ": allocated");
        } catch (OutOfMemoryError e) {
            System.out.println(label + ": " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        int max = Integer.MAX_VALUE;
        attempt("new byte[MAX_VALUE - 1]  ", () -> new byte[max - 1]);
        attempt("new byte[MAX_VALUE - 2]  ", () -> new byte[max - 2]);
        attempt("new long[MAX_VALUE - 1]  ", () -> new long[max - 1]);
        attempt("new long[MAX_VALUE - 2]  ", () -> new long[max - 2]);
        attempt("new Object[MAX_VALUE - 1]", () -> new Object[max - 1]);
        attempt("new Object[MAX_VALUE - 2]", () -> new Object[max - 2]);
        attempt("new Object[MAX_VALUE - 3]", () -> new Object[max - 3]);
    }
}
