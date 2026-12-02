public class SpreadBits {

    // All 32 bits of an int, in groups of 8.
    static String bits(int x) {
        String s = String.format("%32s", Integer.toBinaryString(x)).replace(' ', '0');
        return s.substring(0, 8) + " " + s.substring(8, 16) + " " + s.substring(16, 24) + " " + s.substring(24);
    }

    public static void main(String[] args) {
        String key = "Ashwin";
        int h = key.hashCode();
        int shifted = h >>> 16;
        int hash = h ^ shifted;          // what HashMap.hash() computes (JDK 21)
        int n = 16;

        System.out.println("h          = " + bits(h) + "  (" + h + ")");
        System.out.println("h >>> 16   = " + bits(shifted) + "  (" + shifted + ")");
        System.out.println("h ^ (h>>>16) " + bits(hash) + "  (" + hash + ")");
        System.out.println("n - 1      = " + bits(n - 1) + "  (" + (n - 1) + ")");
        System.out.println("index      = " + bits((n - 1) & hash) + "  (" + ((n - 1) & hash) + ")");
        System.out.println();
        System.out.println("without spreading, index would be " + ((n - 1) & h));
    }
}
