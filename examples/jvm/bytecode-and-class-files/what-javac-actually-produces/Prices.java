import java.util.List;

public class Prices {

    static long total(List<Integer> prices) {
        long sum = 0;
        for (int p : prices) sum += p;
        return sum;
    }

    public static void main(String[] args) {
        System.out.println(total(List.of(1299, 899, 450)));
    }
}
// @javap
