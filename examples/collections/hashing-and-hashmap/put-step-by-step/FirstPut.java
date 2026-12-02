import java.util.HashMap;
import java.util.Map;

public class FirstPut {

    public static void main(String[] args) {
        Map<Integer, String> employees = new HashMap<>();

        System.out.println(employees.put(101, "Ashwin"));    // a new key
        System.out.println(employees.put(102, "Rahul"));
        System.out.println(employees.put(103, "Gowtham"));

        System.out.println(employees.put(102, "Rahul K"));   // an existing key

        System.out.println(employees.get(103));
        System.out.println(employees.get(999));             // a key that isn't there
        System.out.println(employees.size());
        System.out.println(employees);
    }
}
