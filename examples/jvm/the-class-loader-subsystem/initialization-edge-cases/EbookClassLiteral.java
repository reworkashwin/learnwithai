public class EbookClassLiteral {

    static int log(String what) { System.out.println("    -> " + what); return 1; }

    interface Discounted {
        int DISCOUNT_STEPS = log("Discounted initialized");
        default int discount() { return 10; }
    }

    static class Ebook implements Discounted {
        static { log("Ebook initialized"); }
    }

    public static void main(String[] args) {
        System.out.println("1. Ebook.class");
        Class<?> c = Ebook.class;
        System.out.println("   got " + c.getSimpleName() + "; its interfaces: " + java.util.Arrays.toString(c.getInterfaces()));
        System.out.println("2. new Ebook()");
        new Ebook();
    }
}
