// @javap
public class ArrayBytecode {
    static int[] pageCounts() {
        int[] pages = new int[3];
        pages[0] = 412;
        return pages;
    }

    static String[] titles() {
        String[] titles = new String[2];
        titles[0] = "Dune";
        return titles;
    }

    static int[][] grid() {
        return new int[3][4];
    }

    static int total(int[] pages) {
        int sum = 0;
        for (int i = 0; i < pages.length; i++) {
            sum += pages[i];
        }
        return sum;
    }

    public static void main(String[] args) {
        System.out.println(total(pageCounts()) + " " + titles()[0] + " " + grid()[2].length);
    }
}
