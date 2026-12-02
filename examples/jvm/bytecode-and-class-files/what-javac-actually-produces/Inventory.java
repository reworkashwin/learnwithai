import java.util.HashMap;
import java.util.Map;

public class Inventory {

    static int stockOf(Map<String, Integer> inventory, String isbn) {
        int stock = inventory.get(isbn);              // Rahul's line
        return stock;
    }

    public static void main(String[] args) {
        Map<String, Integer> inventory = new HashMap<>();
        inventory.put("978-0441013593", 7);           // Dune: 7 copies
        System.out.println(stockOf(inventory, "978-0441013593"));
        System.out.println(stockOf(inventory, "978-0141439518"));   // Emma: not in the map
    }
}
// @javap
// @expect-exit: 1
