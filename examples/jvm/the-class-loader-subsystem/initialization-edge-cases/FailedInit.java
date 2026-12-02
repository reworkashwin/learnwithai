public class FailedInit {

    static class TaxRates {
        static final double GST = loadRate("gst");     // fails: the config is missing
        static double loadRate(String key) {
            throw new IllegalStateException("no tax rate configured for '" + key + "'");
        }
    }

    public static void main(String[] args) {
        for (int attempt = 1; attempt <= 2; attempt++) {
            try {
                System.out.println("attempt " + attempt + ": GST = " + TaxRates.GST);
            } catch (Throwable t) {
                System.out.println("attempt " + attempt + ": " + t);
                System.out.println("    cause: " + t.getCause());
                if (attempt == 2) {
                    System.out.println("the full stack trace of attempt 2, as a log would show it:");
                    t.printStackTrace(System.out);
                }
            }
        }
        try {
            Class.forName("com.bookshelf.TaxRates");
        } catch (ClassNotFoundException e) {
            System.out.println("Class.forName of a class that doesn't exist: " + e);
        }
    }
}
// @run-on: 21
