import java.io.InputStream;

public class MissingClass {

    static class Inventory { int stock() { return 7; } }

    /** The checkout code. It refers to Inventory, but only on its third line. */
    public static class Checkout implements Runnable {
        public void run() {
            System.out.println("checkout: started");
            System.out.println("checkout: computing the total");
            System.out.println("checkout: stock = " + new Inventory().stock());
            System.out.println("checkout: finished");
        }
    }

    /** Loads classes from MissingClass's own .class files, but pretends Inventory.class was deleted. */
    static class ShippedWithoutInventory extends ClassLoader {
        ShippedWithoutInventory() { super("shipped", ClassLoader.getPlatformClassLoader()); }

        @Override protected Class<?> findClass(String name) throws ClassNotFoundException {
            if (name.equals("MissingClass$Inventory")) throw new ClassNotFoundException(name);
            try (InputStream in = MissingClass.class.getResourceAsStream("/" + name.replace('.', '/') + ".class")) {
                if (in == null) throw new ClassNotFoundException(name);
                byte[] bytes = in.readAllBytes();
                return defineClass(name, bytes, 0, bytes.length);
            } catch (java.io.IOException e) {
                throw new ClassNotFoundException(name, e);
            }
        }
    }

    public static void main(String[] args) throws Exception {
        Class<?> c = new ShippedWithoutInventory().loadClass("MissingClass$Checkout");
        System.out.println("Checkout loaded by: " + c.getClassLoader().getName());
        Runnable checkout = (Runnable) c.getDeclaredConstructor().newInstance();
        try {
            checkout.run();
        } catch (NoClassDefFoundError e) {
            System.out.println("failed with: " + e);
            System.out.println("caused by:   " + e.getCause());
        }
    }
}
// @run-on: 21
