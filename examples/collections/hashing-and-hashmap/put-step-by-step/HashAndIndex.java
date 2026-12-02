public class HashAndIndex {

    // The same two formulas java.util.HashMap uses (JDK 21):
    //   hash  = h ^ (h >>> 16)      where h = key.hashCode()
    //   index = (n - 1) & hash      where n = table length (a power of two)
    static int spread(int h) {
        return h ^ (h >>> 16);
    }

    static String bits(int x) {
        String s = String.format("%32s", Integer.toBinaryString(x)).replace(' ', '0');
        return s.substring(16, 24) + " " + s.substring(24);     // show the lowest 16 bits
    }

    static void show(Object key, int n) {
        int h = key.hashCode();
        int hash = spread(h);
        int index = (n - 1) & hash;
        System.out.printf("%-10s hashCode=%-11d hash=%-11d low bits=%s  index=%d%n",
                key instanceof String ? "\"" + key + "\"" : key, h, hash, bits(hash), index);
    }

    public static void main(String[] args) {
        int n = 16;
        System.out.println("Table length n = " + n + ", mask n-1 = " + (n - 1) + " = " + bits(n - 1));
        System.out.println();
        for (Object key : new Object[] { 101, 102, 103, 117, "Ashwin", "Aa", "BB" }) {
            show(key, n);
        }

        System.out.println();
        System.out.println("Why spread the bits? Keys whose hash codes differ only in high bits:");
        for (int h : new int[] { 65_536, 131_072, 196_608 }) {
            System.out.printf("hashCode=%-7d without spreading -> index %d, with spreading -> index %d%n",
                    h, (n - 1) & h, (n - 1) & spread(h));
        }
    }
}
