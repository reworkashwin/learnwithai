public class NewBook {

    static class Book {
        String title;
        int pages = 100;

        Book(String title) {
            this.title = title;
        }
    }

    static String loudly(String s) {
        System.out.println("evaluating the argument " + s);
        return s.toUpperCase();
    }

    public static void main(String[] args) {
        Book b = new Book("Dune");
        new Book("Emma");                       // the result is never stored
        Book c = new Book(loudly("Ulysses"));
        System.out.println(b.title + ", " + b.pages + " pages");
        System.out.println(c.title + ", " + c.pages + " pages");
    }
}
// @javap
