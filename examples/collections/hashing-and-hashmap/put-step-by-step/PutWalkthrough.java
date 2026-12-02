import java.util.HashMap;
import java.util.Map;

public class PutWalkthrough {

    public static void main(String[] args) {
        Map<Integer, String> employees = new HashMap<>();

        System.out.println(employees.put(101, "Ashwin"));
        System.out.println(employees.put(102, "Rahul"));
        System.out.println(employees.put(103, "Gowtham"));
        System.out.println(employees.put(102, "Rahul K"));
        System.out.println(employees.put(117, "Meera"));

        System.out.println(employees.size() + " " + employees);
    }
}
