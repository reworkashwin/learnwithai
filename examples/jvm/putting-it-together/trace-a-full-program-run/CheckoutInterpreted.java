// @run-on: 21
// @jvm-flags: -Xmx16m -Xms16m -Xint -XX:+PrintCompilation -Xlog:class+load,class+init=debug,gc:stdout:none
// @stdout-filter: ^Using G1$|^PriceList source:|^Start class verification for: PriceList$|^End class verification for: PriceList$|^Thread "main" is initializing PriceList$|^[0-9]+ Initializing 'PriceList'|^Thread "main" recursively initializing PriceList$|CheckoutInterpreted::|^GC\([0-9]+\) Pause Young|^28000000$
// @nondeterministic: The init counter, the class address, and the pause times change between runs. -Xint leaves no compilation line for this class.

class PriceList {
    static int price = 40;
}

public class CheckoutInterpreted {
    static byte[] lastSlip;

    static int lineTotal(int copies) {
        return copies * PriceList.price;
    }

    public static void main(String[] args) {
        int sum = 0;
        for (int i = 0; i < 200_000; i++) {
            sum += lineTotal(i & 7);
            byte[] slip = new byte[128];
            slip[0] = 1;
            lastSlip = slip;
        }
        lastSlip = null;
        System.out.println(sum);
    }
}
