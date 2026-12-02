/**
 * Fixture for the object-creation simulation (src/lib/sim/object-creation.ts).
 * Every "== op" marker is followed by what that `new` printed: static initializers (once per class), then each
 * field initializer, instance initializer and constructor body, with the object's fields as they were at that moment.
 */
public class CreationFixture {

    static class Item {
        static { System.out.println("   <clinit> Item"); }
        int stock = num("Item: initializer of stock", 1);

        Item() {
            note("Item(): body");
        }

        String state() { return "stock=" + stock; }
        void note(String where) { System.out.println("   " + where + "  [" + state() + "]"); }
        int num(String where, int v) { note(where); return v; }
        String str(String where, String v) { note(where); return v; }
    }

    static class Book extends Item {
        static { System.out.println("   <clinit> Book"); }
        String title = str("Book: initializer of title", "untitled");
        { note("Book: instance initializer block"); }
        int pages = num("Book: initializer of pages", 100);

        Book(String title) {
            super();
            note("Book(String): body starts");
            this.title = title;
            note("Book(String): body ends");
        }

        @Override String state() { return super.state() + " title=" + title + " pages=" + pages; }
    }

    static class Ebook extends Book {
        static { System.out.println("   <clinit> Ebook"); }
        int sizeMb = num("Ebook: initializer of sizeMb", 1);

        Ebook(String title) {
            this(title, 2);
            note("Ebook(String): body after this(...)");
        }

        Ebook(String title, int sizeMb) {
            super(title);
            note("Ebook(String,int): body starts");
            this.sizeMb = sizeMb;
            note("Ebook(String,int): body ends");
        }

        @Override String state() { return super.state() + " sizeMb=" + sizeMb; }
    }

    static void op(String s) { System.out.println("== " + s); }
    static void done(Item it) { System.out.println("   main gets  [" + it.state() + "]"); }

    public static void main(String[] args) {
        op("new Book(\"Dune\")");        done(new Book("Dune"));
        op("new Ebook(\"Dune\", 5)");    done(new Ebook("Dune", 5));
        op("new Ebook(\"Emma\")");       done(new Ebook("Emma"));
        op("new Item()");                done(new Item());
        op("end");
    }
}
// @javap
