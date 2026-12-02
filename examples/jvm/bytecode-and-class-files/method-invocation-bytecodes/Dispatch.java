public class Dispatch {

    static class Item { String kind() { return "item"; } }
    static class Book extends Item { @Override String kind() { return "book"; } }
    static class Comic extends Book { @Override String kind() { return "comic"; } }

    // Overloads: javac picks one using the STATIC (declared) type of the argument.
    static String label(Item i) { return "label(Item)"; }
    static String label(Book b) { return "label(Book)"; }

    public static void main(String[] args) {
        Item[] shelf = { new Item(), new Book(), new Comic() };
        for (Item it : shelf) {
            // One invokevirtual instruction, three different methods run.
            System.out.println(it.kind() + " / " + label(it));
        }
        Book b = new Comic();
        System.out.println(b.kind() + " / " + label(b));
    }
}
// @javap
