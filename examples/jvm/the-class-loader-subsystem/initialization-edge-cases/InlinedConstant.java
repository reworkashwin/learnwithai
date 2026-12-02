public class InlinedConstant {

    static class Limits {
        static final int MAX_CART = 10;              // constant variable
        static final Integer MAX_WISHLIST = 10;      // not a constant variable
    }

    public static void main(String[] args) {
        System.out.println("MAX_CART = " + Limits.MAX_CART + ", MAX_WISHLIST = " + Limits.MAX_WISHLIST);
    }
}
// @javap: -c -v -p
