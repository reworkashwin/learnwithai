import java.util.Arrays;

public class ArrayRules {
    public static void main(String[] args) {
        int[] pages = {412, 474, 188};
        String[] titles = {"Dune", "Emma"};
        int[][] grid = new int[2][3];

        // 1. Every array is an object with a runtime class.
        System.out.println(pages.getClass().getName() + " | " + titles.getClass().getName() + " | " + grid.getClass().getName());
        System.out.println("superclass: " + pages.getClass().getSuperclass().getName());
        System.out.println("interfaces: " + Arrays.toString(pages.getClass().getInterfaces()));
        System.out.println("component type of int[][]: " + grid.getClass().getComponentType().getName());
        System.out.println("int[] instanceof Object? " + ((Object) pages instanceof Object));

        // 2. Bounds are checked on every access.
        try {
            System.out.println(pages[3]);
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println(e);
        }

        // 3. Arrays are covariant, so stores are checked at run time.
        Object[] things = titles;            // compiles: String[] is a subtype of Object[]
        try {
            things[0] = Integer.valueOf(412);  // but the array really is a String[]
        } catch (ArrayStoreException e) {
            System.out.println(e);
        }

        // 4. clone() of a 2-D array is shallow: the rows are shared.
        int[][] copy = grid.clone();
        copy[0][0] = 99;
        System.out.println("grid[0][0] after changing copy: " + grid[0][0] + ", same row object? " + (copy[0] == grid[0]));
    }
}
