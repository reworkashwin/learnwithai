public class EmployeeSearch {

    record Employee(int id, String name) {}

    public static void main(String[] args) {
        // Bookshelf has 10,000 employees, with IDs 1 to 10,000, stored in an array.
        Employee[] staff = new Employee[10_000];
        for (int i = 0; i < staff.length; i++) {
            staff[i] = new Employee(i + 1, "Employee " + (i + 1));
        }

        for (int wanted : new int[] { 3, 5_000, 10_000, 12_345 }) {
            int checked = 0;
            Employee found = null;
            for (Employee e : staff) {          // look at each employee, one by one
                checked++;
                if (e.id() == wanted) {
                    found = e;
                    break;
                }
            }
            System.out.printf("Looking for ID %,6d: checked %,6d employees -> %s%n",
                    wanted, checked, found == null ? "not found" : found.name());
        }
    }
}
