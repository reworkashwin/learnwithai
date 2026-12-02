public class Delegation {

    static class Book { }

    /** A class loader that only reports what it's asked, then follows the normal rules. */
    static class LoggingLoader extends ClassLoader {
        LoggingLoader(ClassLoader parent) { super("logging", parent); }

        @Override
        protected Class<?> loadClass(String name, boolean resolve) throws ClassNotFoundException {
            System.out.println("  logging.loadClass(\"" + name + "\")");
            return super.loadClass(name, resolve);   // the standard algorithm: parent first
        }

        @Override
        protected Class<?> findClass(String name) throws ClassNotFoundException {
            System.out.println("  logging.findClass(\"" + name + "\")  <- only reached if every parent failed");
            throw new ClassNotFoundException(name);
        }
    }

    static String who(Class<?> c) {
        return c.getClassLoader() == null ? "bootstrap" : c.getClassLoader().getName();
    }

    public static void main(String[] args) throws Exception {
        LoggingLoader logging = new LoggingLoader(ClassLoader.getSystemClassLoader());

        System.out.println("1. ask for java.lang.String");
        Class<?> s = logging.loadClass("java.lang.String");
        System.out.println("   defined by: " + who(s) + ", same as String.class? " + (s == String.class));

        System.out.println("2. ask for Delegation$Book");
        Class<?> b = logging.loadClass("Delegation$Book");
        System.out.println("   defined by: " + who(b) + ", same as Book.class? " + (b == Book.class));

        System.out.println("3. ask for com.bookshelf.Missing");
        try {
            logging.loadClass("com.bookshelf.Missing");
        } catch (ClassNotFoundException e) {
            System.out.println("   " + e);
        }

        System.out.println("4. try to define our own java.lang.Fake");
        try {
            byte[] anyBytes = new byte[0];
            new ClassLoader() {
                Class<?> sneak() { return defineClass("java.lang.Fake", anyBytes, 0, 0); }
            }.sneak();
        } catch (SecurityException e) {
            System.out.println("   " + e);
        }
    }
}
// @run-on: 21
