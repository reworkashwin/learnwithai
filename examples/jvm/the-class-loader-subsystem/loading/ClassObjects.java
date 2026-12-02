public class ClassObjects {

    static class Book {
        static { System.out.println("  [Book is being initialized]"); }
        String title = "Dune";
    }

    public static void main(String[] args) throws Exception {
        // Where does the JVM find the bytes of a class?
        System.out.println("String.class bytes come from: " + String.class.getResource("String.class"));
        java.net.URL mine = ClassObjects.class.getResource("ClassObjects$Book.class");
        System.out.println("Book.class bytes come from:   " + mine.getProtocol() + ":…/" + mine.getPath().replaceAll(".*/", ""));

        // A class literal gives the Class object: loading, but no initialization yet.
        Class<?> c1 = Book.class;
        System.out.println("got Book.class: " + c1.getName());

        // Creating an object triggers initialization (the static block runs once).
        Book b = new Book();
        Class<?> c2 = b.getClass();
        Class<?> c3 = Class.forName("ClassObjects$Book");

        // One class, one Class object: every route returns the same one.
        System.out.println("same Class object? " + (c1 == c2 && c2 == c3));
        System.out.println("its loader: " + c1.getClassLoader().getName());
        System.out.println("fields: " + java.util.Arrays.toString(c1.getDeclaredFields()));
    }
}
// @run-on: 21
