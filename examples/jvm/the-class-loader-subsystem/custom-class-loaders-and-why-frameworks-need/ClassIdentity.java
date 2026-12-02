import java.io.InputStream;

public class ClassIdentity {

    public static class Book {
        public String title() { return "Dune"; }
    }

    /** Defines classes from ClassIdentity's own .class files, instead of asking the app loader. */
    static class IsolatedLoader extends ClassLoader {
        IsolatedLoader(String name) { super(name, ClassLoader.getPlatformClassLoader()); }

        @Override protected Class<?> findClass(String name) throws ClassNotFoundException {
            try (InputStream in = ClassIdentity.class.getResourceAsStream("/" + name.replace('.', '/') + ".class")) {
                if (in == null) throw new ClassNotFoundException(name);
                byte[] bytes = in.readAllBytes();
                return defineClass(name, bytes, 0, bytes.length);
            } catch (java.io.IOException e) {
                throw new ClassNotFoundException(name, e);
            }
        }
    }

    public static void main(String[] args) throws Exception {
        Class<?> appBook = Book.class;
        Class<?> isoBook = new IsolatedLoader("isolated").loadClass("ClassIdentity$Book");
        Class<?> isoBook2 = new IsolatedLoader("isolated-2").loadClass("ClassIdentity$Book");

        System.out.println("names:   " + appBook.getName() + " | " + isoBook.getName() + " | " + isoBook2.getName());
        System.out.println("loaders: " + appBook.getClassLoader().getName() + " | "
                + isoBook.getClassLoader().getName() + " | " + isoBook2.getClassLoader().getName());
        System.out.println("same class? app==isolated: " + (appBook == isoBook)
                + ", isolated==isolated-2: " + (isoBook == isoBook2));

        Object book = isoBook.getDeclaredConstructor().newInstance();
        System.out.println("book instanceof Book? " + (book instanceof Book));
        System.out.println("its title, called reflectively: " + isoBook.getMethod("title").invoke(book));
        try {
            Book b = (Book) book;
        } catch (ClassCastException e) {
            // The message contains identity hash codes like @1b6d3586, which change on every run.
            System.out.println("cast failed: " + e.getMessage().replaceAll("@[0-9a-f]+", "@…"));
        }
    }
}
// @run-on: 21
