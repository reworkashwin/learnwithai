import java.io.InputStream;

/** What if IsolatedLoader's parent were null (the bootstrap loader) instead of the platform loader? */
public class ParentNull {

    public static class Book {
        public String title() { return "Dune"; }
    }

    static class IsolatedLoader extends ClassLoader {
        IsolatedLoader(String name) { super(name, null); }                     // parent: the bootstrap loader

        @Override protected Class<?> findClass(String name) throws ClassNotFoundException {
            try (InputStream in = ParentNull.class.getResourceAsStream("/" + name.replace('.', '/') + ".class")) {
                if (in == null) throw new ClassNotFoundException(name);
                byte[] bytes = in.readAllBytes();
                return defineClass(name, bytes, 0, bytes.length);
            } catch (java.io.IOException e) {
                throw new ClassNotFoundException(name, e);
            }
        }
    }

    static String name(ClassLoader l) { return l == null ? "bootstrap" : l.getName(); }

    public static void main(String[] args) throws Exception {
        Class<?> isoBook = new IsolatedLoader("isolated").loadClass("ParentNull$Book");
        Object book = isoBook.getDeclaredConstructor().newInstance();
        System.out.println("defined by: " + isoBook.getClassLoader().getName() + ", parent: " + name(isoBook.getClassLoader().getParent()));
        System.out.println("its superclass " + isoBook.getSuperclass().getName() + " comes from: " + name(isoBook.getSuperclass().getClassLoader()));
        System.out.println("title: " + isoBook.getMethod("title").invoke(book));
        try {                                                                  // java.sql lives in the platform loader
            new IsolatedLoader("isolated").loadClass("java.sql.Date");
        } catch (Exception e) {
            System.out.println("java.sql.Date: " + e);
        }
    }
}
// @run-on: 21
