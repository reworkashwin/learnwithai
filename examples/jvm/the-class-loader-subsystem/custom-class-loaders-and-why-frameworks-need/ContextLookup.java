/** Library code that looks up an application class by name, the way bootstrap-loaded JDK code would. */
public class ContextLookup {

    public static class PaymentPlugin { }                                    // an application class

    static Class<?> lookUp(String name, ClassLoader loader) {
        try {
            return Class.forName(name, false, loader);
        } catch (ClassNotFoundException e) {
            System.out.println("  not found: " + e);
            return null;
        }
    }

    public static void main(String[] args) {
        String name = "ContextLookup$PaymentPlugin";
        System.out.println("1. through the bootstrap loader (what java.base code sees as its own loader):");
        lookUp(name, null);
        System.out.println("2. through the thread's context loader:");
        Class<?> c = lookUp(name, Thread.currentThread().getContextClassLoader());
        System.out.println("  found: " + c.getName() + ", defined by " + c.getClassLoader().getName());
    }
}
// @run-on: 21
