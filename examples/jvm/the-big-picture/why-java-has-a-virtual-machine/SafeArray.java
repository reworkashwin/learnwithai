public class SafeArray {

    public static void main(String[] args) {
        int[] pages = new int[3];          // valid indexes: 0, 1, 2
        try {
            pages[5] = 412;                // outside the array
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("The JVM stopped it: " + e.getMessage());
        }
    }
}
