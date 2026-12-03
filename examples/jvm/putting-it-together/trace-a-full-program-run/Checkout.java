// @run-on: 21
// @javap
// @jvm-flags: -Xmx16m -Xms16m -XX:+PrintCompilation -Xlog:class+load,class+init=debug,gc:stdout:none
// @stdout-filter: ^Using G1$|^PriceList source:|^Start class verification for: PriceList$|^End class verification for: PriceList$|^Thread "main" is initializing PriceList$|^[0-9]+ Initializing 'PriceList'|^Thread "main" recursively initializing PriceList$|Checkout::|^GC\([0-9]+\) Pause Young|^28000000$
// @nondeterministic: Compile ids, the init counter, the class address, and the pause times change between runs. A later line may say "made not entrant". This lesson uses the method names, the bytecode sizes, @ 4, Using G1, Pause Young (G1 Evacuation Pause), and 28000000.

class PriceList {
    static int price = 40;
}

public class Checkout {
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
