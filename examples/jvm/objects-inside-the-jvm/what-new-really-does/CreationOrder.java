public class CreationOrder {

    static class Item {
        int stock = note("Item: field initializer stock = 1", 1);

        Item() {
            note("Item(): constructor body", 0);
        }

        int note(String what, int value) {
            System.out.println(what + "   " + this);
            return value;
        }
    }

    static class Book extends Item {
        String title = "untitled";
        { note("Book: instance initializer block", 0); }
        int pages = note("Book: field initializer pages = 100", 100);

        Book(String title) {
            super();                         // javac would add this line if we didn't
            note("Book(String): body starts", 0);
            this.title = title;
            note("Book(String): body ends", 0);
        }

        @Override public String toString() {
            return "[stock=" + stock + " title=" + title + " pages=" + pages + "]";
        }
    }

    public static void main(String[] args) {
        System.out.println("new Book(\"Dune\"):");
        Book b = new Book("Dune");
        System.out.println("main has " + b);
    }
}
// @javap
