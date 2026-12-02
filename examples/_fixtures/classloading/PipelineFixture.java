/**
 * Fixture for the class-loading-pipeline simulation (src/lib/sim/classloading.ts).
 * Each "== op" marker is followed by the real HotSpot class+load / class+init log lines that operation caused.
 */
public class PipelineFixture {

    static class Book {
        static final int MAX_PAGES = 5000;
        static int printed = 7;
        static { System.out.println("   Book.<clinit>"); }
        static void reprint() { printed++; }
    }
    static class Furniture { static int made = 1; static { System.out.println("   Furniture.<clinit>"); } }
    static class Shelf extends Furniture { static int shelves = 2; static { System.out.println("   Shelf.<clinit>"); } }
    static class Comic { static int stock = 3; static { System.out.println("   Comic.<clinit>"); } }
    static class Manga extends Comic { static { System.out.println("   Manga.<clinit>"); } }
    static class Magazine { static { System.out.println("   Magazine.<clinit>"); } }

    static void op(String s) { System.out.println("== " + s); }

    public static void main(String[] args) throws Exception {
        op("Book.class");                 Class<?> c = Book.class;
        op("new Book[3]");                Book[] arr = new Book[3];
        op("Book.MAX_PAGES");             int m = Book.MAX_PAGES;
        op("Book.printed");               int p = Book.printed;
        op("Book.reprint()");             Book.reprint();
        op("new Shelf()");                new Shelf();
        op("Manga.stock");                int s = Manga.stock;
        op("forName Magazine noinit");    Class.forName("PipelineFixture$Magazine", false, PipelineFixture.class.getClassLoader());
        op("forName Magazine");           Class.forName("PipelineFixture$Magazine");
        op("new java.sql.Date(0)");       new java.sql.Date(0);
        op("end");
    }
}
// @run-on: 21
// @jvm-flags: -Xlog:class+load=info,class+init=debug:stdout:none
// @stdout-filter: ^(== |   |PipelineFixture|java\.sql\.|java\.util\.Date |.*'PipelineFixture|.*verification for: (PipelineFixture|java\.sql|java\.util\.Date)|.*'java/sql|.*'java/util/Date')
// @nondeterministic: "Initializing" log lines contain a counter and a memory address that change between runs
