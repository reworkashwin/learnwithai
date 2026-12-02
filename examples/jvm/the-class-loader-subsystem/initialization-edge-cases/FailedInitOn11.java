public class FailedInitOn11 {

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
            }
        }
        try {
            Class.forName("com.bookshelf.TaxRates");
        } catch (ClassNotFoundException e) {
            System.out.println("Class.forName of a class that doesn't exist: " + e);
        }
    }
}
// @run-on: 11
// @javac-flags: --release 11
