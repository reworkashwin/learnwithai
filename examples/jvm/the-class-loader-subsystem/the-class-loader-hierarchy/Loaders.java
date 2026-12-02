public class Loaders {

    static String describe(ClassLoader l) {
        return l == null ? "bootstrap (shown as null)" : l.getName();
    }

    public static void main(String[] args) {
        Class<?>[] classes = { String.class, java.util.HashMap.class, java.sql.Date.class,
                               java.net.http.HttpClient.class, Loaders.class };
        for (Class<?> c : classes) {
            System.out.printf("%-26s module %-14s loader: %s%n",
                    c.getSimpleName(), c.getModule().isNamed() ? c.getModule().getName() : "(unnamed)", describe(c.getClassLoader()));
        }

        System.out.println();
        System.out.print("parent chain from the app loader: ");
        for (ClassLoader l = Loaders.class.getClassLoader(); ; l = l.getParent()) {
            System.out.print(describe(l));
            if (l == null) break;
            System.out.print("  ->  ");
        }
        System.out.println();
        System.out.println("app loader == ClassLoader.getSystemClassLoader()? "
                + (Loaders.class.getClassLoader() == ClassLoader.getSystemClassLoader()));
        System.out.println("platform loader == ClassLoader.getPlatformClassLoader()? "
                + (ClassLoader.getSystemClassLoader().getParent() == ClassLoader.getPlatformClassLoader()));
    }
}
// @run-on: 21
