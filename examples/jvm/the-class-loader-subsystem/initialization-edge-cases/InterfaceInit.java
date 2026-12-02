public class InterfaceInit {

    static int log(String what) { System.out.println("    -> " + what); return 1; }

    interface Priced {
        int CURRENCY_DIGITS = log("Priced initialized");      // not a constant: needs code to run
        int price();
    }

    interface Discounted {
        int DISCOUNT_STEPS = log("Discounted initialized");
        default int discount() { return 10; }                 // a default method
    }

    static class Book implements Priced {
        static { log("Book initialized"); }
        public int price() { return 499; }
    }

    static class Ebook implements Discounted {
        static { log("Ebook initialized"); }
    }

    public static void main(String[] args) {
        System.out.println("1. new Book()  (Book implements Priced)");
        new Book();
        System.out.println("2. Priced.CURRENCY_DIGITS");
        int d = Priced.CURRENCY_DIGITS;
        System.out.println("3. new Ebook()  (Ebook implements Discounted, which has a default method)");
        new Ebook();
    }
}
