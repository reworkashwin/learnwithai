import java.io.InputStream;

/** The exercise solution: the isolated loaders share Book with main, but each still defines its own Report. */
public class ClassIdentityShared {

    public static class Book {
        public String title() { return "Dune"; }
    }

    public static class Report {
        public String name() { return "sales"; }
    }

    static class IsolatedLoader extends ClassLoader {
        IsolatedLoader(String name) { super(name, ClassLoader.getPlatformClassLoader()); }

        @Override protected Class<?> loadClass(String name, boolean resolve) throws ClassNotFoundException {
            if (name.equals("ClassIdentityShared$Book"))                       // the shared type: always the app loader's
                return ClassIdentityShared.class.getClassLoader().loadClass(name);
            return super.loadClass(name, resolve);                             // everything else: as before
        }

        @Override protected Class<?> findClass(String name) throws ClassNotFoundException {
            try (InputStream in = ClassIdentityShared.class.getResourceAsStream("/" + name.replace('.', '/') + ".class")) {
                if (in == null) throw new ClassNotFoundException(name);
                byte[] bytes = in.readAllBytes();
                return defineClass(name, bytes, 0, bytes.length);
            } catch (java.io.IOException e) {
                throw new ClassNotFoundException(name, e);
            }
        }
    }

    public static void main(String[] args) throws Exception {
        IsolatedLoader isolated = new IsolatedLoader("isolated"), isolated2 = new IsolatedLoader("isolated-2");

        Class<?> isoBook = isolated.loadClass("ClassIdentityShared$Book");
        System.out.println("same Book? " + (isoBook == Book.class) + ", defined by: " + isoBook.getClassLoader().getName());
        Object book = isoBook.getDeclaredConstructor().newInstance();
        System.out.println("book instanceof Book? " + (book instanceof Book) + ", cast works: " + ((Book) book).title());

        Class<?> isoReport = isolated.loadClass("ClassIdentityShared$Report");
        Class<?> isoReport2 = isolated2.loadClass("ClassIdentityShared$Report");
        System.out.println("Report defined by: " + isoReport.getClassLoader().getName() + " | " + isoReport2.getClassLoader().getName());
        System.out.println("Report differs? app vs isolated: " + (isoReport != Report.class)
                + ", isolated vs isolated-2: " + (isoReport != isoReport2));
    }
}
// @run-on: 21
