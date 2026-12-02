// @jvm-flags: -Xmx64m
public class MaxArrayLength {
    static void tryAllocate(String label, int length) {
        try {
            int[] pages = new int[length];
            System.out.println(label + ": allocated, length " + pages.length);
        } catch (OutOfMemoryError e) {
            System.out.println(label + ": " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        tryAllocate("new int[1_000]                 ", 1_000);
        tryAllocate("new int[Integer.MAX_VALUE]     ", Integer.MAX_VALUE);
        tryAllocate("new int[Integer.MAX_VALUE - 1] ", Integer.MAX_VALUE - 1);
        tryAllocate("new int[Integer.MAX_VALUE - 2] ", Integer.MAX_VALUE - 2);
        tryAllocate("new int[100_000_000]           ", 100_000_000);
        try {
            int[] broken = new int[-1];
        } catch (NegativeArraySizeException e) {
            System.out.println("new int[-1]: " + e);
        }
    }
}
