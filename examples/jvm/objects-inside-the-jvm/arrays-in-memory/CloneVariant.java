public class CloneVariant {
    public static void main(String[] args) {
        int[][] grid = new int[2][3];
        int[][] copy = grid.clone();

        copy[0] = new int[3];   // replace a row in the copy
        copy[0][0] = 99;        // write into the new row
        copy[1][0] = 7;         // write into a row the copy still shares

        System.out.println("grid[0][0] = " + grid[0][0]);
        System.out.println("grid[1][0] = " + grid[1][0]);
        System.out.println("same row 0? " + (copy[0] == grid[0]) + ", same row 1? " + (copy[1] == grid[1]));
    }
}
