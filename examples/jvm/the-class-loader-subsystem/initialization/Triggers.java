public class Triggers {

    static class Book {
        static final int MAX_PAGES = 5000;          // compile-time constant
        static int printed = 0;                      // ordinary static field
        static { System.out.println("    -> Book initialized"); }
        static void reprint() { printed++; }
    }
    static class Furniture { static { System.out.println("    -> Furniture initialized"); } }
    static class Shelf extends Furniture { static { System.out.println("    -> Shelf initialized"); } }

    static class Comic { static int stock = 3; static { System.out.println("    -> Comic initialized"); } }
    static class Manga extends Comic { static { System.out.println("    -> Manga initialized"); } }

    static class Magazine { static { System.out.println("    -> Magazine initialized"); } }

    static void step(String what) { System.out.println(what); }

    public static void main(String[] args) throws Exception {
        step("1. Book.class (class literal)");             Class<?> c = Book.class;
        step("2. new Book[3] (array of Books)");            Book[] shelf = new Book[3];
        step("3. Book.MAX_PAGES (constant)");               int max = Book.MAX_PAGES;
        step("4. Class.forName(name, false, loader)");      Class.forName("Triggers$Book", false, Triggers.class.getClassLoader());
        step("5. Book.printed (static field read)");        int p = Book.printed;
        step("6. Book.reprint() (Book is already initialized)"); Book.reprint();
        step("7. new Shelf() (a subclass)");                new Shelf();
        step("8. Manga.stock (field declared in Comic)");   int s = Manga.stock;
        step("9. Class.forName(\"Triggers$Magazine\")");   Class.forName("Triggers$Magazine");
        step("10. new Manga()");                            new Manga();
    }
}
