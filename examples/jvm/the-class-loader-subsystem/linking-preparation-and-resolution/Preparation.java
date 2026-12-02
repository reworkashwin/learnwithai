public class Preparation {

    static class Shelf {
        // Initializers run top to bottom. The first one peeks at fields that come later.
        static String report = peek();
        static int capacity = 40;
        static String label = new String("Sci-fi");
        static boolean open = true;
        static double rating = 4.5;
        static final int MAX_SHELVES = 12;   // a compile-time constant (ConstantValue attribute)

        static String peek() {
            return "during init: capacity=" + capacity + ", label=" + label + ", open=" + open
                    + ", rating=" + rating + ", MAX_SHELVES (read by reflection)=" + readMaxShelves();
        }

        // javac would copy the constant 12 into any expression that mentions MAX_SHELVES,
        // so read the field itself through reflection to see what the JVM really stored.
        static int readMaxShelves() {
            try {
                return Shelf.class.getDeclaredField("MAX_SHELVES").getInt(null);
            } catch (ReflectiveOperationException e) {
                throw new IllegalStateException(e);
            }
        }
    }

    public static void main(String[] args) {
        System.out.println(Shelf.report);
        System.out.println("after init:  " + Shelf.peek().substring("during init: ".length()));
    }
}
// @javap: -c -v -p
