import java.io.*;

public class Deserialize {

    /** Not Serializable, but has a no-arg constructor. */
    static class Item {
        String sku = "SKU-unset";

        Item() {
            System.out.println("  Item() runs");
        }
    }

    static class Book extends Item implements Serializable {
        String title;
        int pages = 100;
        transient int views = 7;          // transient: not written to the stream

        Book(String title) {
            System.out.println("  Book(String) runs");
            this.title = title;
        }

        @Override public String toString() {
            return "sku=" + sku + " title=" + title + " pages=" + pages + " views=" + views;
        }
    }

    public static void main(String[] args) throws Exception {
        System.out.println("new Book(\"Dune\"):");
        Book original = new Book("Dune");
        original.sku = "SKU-42";
        original.pages = 412;
        System.out.println("  original: " + original);

        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ObjectOutputStream out = new ObjectOutputStream(bytes)) {
            out.writeObject(original);
        }

        System.out.println("readObject():");
        try (ObjectInputStream in = new ObjectInputStream(new ByteArrayInputStream(bytes.toByteArray()))) {
            Book copy = (Book) in.readObject();
            System.out.println("  copy:     " + copy);
        }
    }
}
