/**
 * Ground truth for the jvm-memory visualization: every preset program, verbatim,
 * run on the real JDK. jvm-memory.test.ts checks the presets appear here unchanged
 * and that the simulator prints the same output.
 * GENERATED from src/lib/sim/jvm-memory.ts PRESETS; regenerate when presets change.
 */
public class JvmMemoryFixture {

    // The lesson's program (StackVsHeap)
    static void preset1() {
        int count = 2;
        Book first = new Book("Dune", 412);
        Book second = first;
        second.pages = 500;
        System.out.println(first.pages);
        addPages(first, 10);
        System.out.println(first.pages);
        replace(first);
        System.out.println(first.title);
        bump(count);
        System.out.println(count);
    }

    // A real copy vs an alias
    static void preset2() {
        Book original = new Book("Dune", 412);
        Book alias = original;
        Book copy = copyOf(original);
        copy.pages = 1;
        alias.pages = 2;
        System.out.println(original.pages);
        System.out.println(copy.pages);
    }

    // Making garbage
    static void preset3() {
        Book a = new Book("Dune", 412);
        Book b = new Book("Emma", 474);
        a = b;
        b = null;
        System.out.println(a.title);
    }

    // Same string literal, same object
    static void preset4() {
        Book x = new Book("Dune", 412);
        Book y = new Book("Dune", 500);
        System.out.println(x == y);
        System.out.println(x.title == y.title);
    }

    // NullPointerException
    static void preset5() {
        Book b = new Book("Dune", 412);
        b = null;
        System.out.println(b.pages);
    }

    // Reachable only through a path
    static void preset6() {
        Book kept = copyOf(new Book("Dune", 412));
        Book alias = kept;
        kept = null;
        System.out.println(alias.title);
        alias = null;
    }

    static void addPages(Book book, int extra) {
        book.pages = book.pages + extra;
    }

    static void replace(Book book) {
        book = new Book("Emma", 474);
    }

    static void bump(int n) {
        n = n + 1;
    }

    static Book copyOf(Book original) {
        return new Book(original.title, original.pages);
    }

    static class Book {
        String title;
        int pages;

        Book(String title, int pages) {
            this.title = title;
            this.pages = pages;
        }
    }

    public static void main(String[] args) {
        System.out.println("== preset 1");
        try { preset1(); } catch (NullPointerException e) { System.out.println("NullPointerException"); }
        System.out.println("== preset 2");
        try { preset2(); } catch (NullPointerException e) { System.out.println("NullPointerException"); }
        System.out.println("== preset 3");
        try { preset3(); } catch (NullPointerException e) { System.out.println("NullPointerException"); }
        System.out.println("== preset 4");
        try { preset4(); } catch (NullPointerException e) { System.out.println("NullPointerException"); }
        System.out.println("== preset 5");
        try { preset5(); } catch (NullPointerException e) { System.out.println("NullPointerException"); }
        System.out.println("== preset 6");
        try { preset6(); } catch (NullPointerException e) { System.out.println("NullPointerException"); }
    }
}
