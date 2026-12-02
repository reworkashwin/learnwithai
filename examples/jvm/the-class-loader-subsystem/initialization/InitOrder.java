public class InitOrder {

    static class Catalog {
        static int books = log("books field", 120);
        static { log("first static block", 0); }
        static int authors = log("authors field", 45);
        static { log("second static block", 0); }

        static int log(String what, int value) {
            System.out.println("  " + what + " (books=" + books + ", authors=" + authors + ")");
            return value;
        }
    }

    public static void main(String[] args) {
        System.out.println("touching Catalog.authors:");
        System.out.println("authors = " + Catalog.authors);
    }
}
// @javap
