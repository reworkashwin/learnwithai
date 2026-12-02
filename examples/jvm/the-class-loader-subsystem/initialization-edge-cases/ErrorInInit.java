public class ErrorInInit {

    static class PriceCache {
        // Asks for an array larger than the JVM allows: the initializer throws OutOfMemoryError.
        static final long[] PRICES = new long[Integer.MAX_VALUE];
    }

    public static void main(String[] args) {
        for (int attempt = 1; attempt <= 2; attempt++) {
            try {
                System.out.println("attempt " + attempt + ": " + PriceCache.PRICES.length);
            } catch (Throwable t) {
                System.out.println("attempt " + attempt + ": " + t);
                System.out.println("    cause: " + t.getCause());
            }
        }
    }
}
