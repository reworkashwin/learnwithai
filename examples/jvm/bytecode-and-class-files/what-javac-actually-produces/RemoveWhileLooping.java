import java.util.ArrayList;
import java.util.List;

public class RemoveWhileLooping {

    static void removeDuring(List<String> titles, String victim) {
        try {
            for (String t : titles) {
                if (t.equals(victim)) titles.remove(t);   // changes the list behind the hidden Iterator
            }
            System.out.println("removed " + victim + ", no exception: " + titles);
        } catch (java.util.ConcurrentModificationException e) {
            System.out.println("removed " + victim + ", then " + e.getClass().getSimpleName());
        }
    }

    public static void main(String[] args) {
        removeDuring(new ArrayList<>(List.of("Dune", "Emma", "Ulysses")), "Dune");
        removeDuring(new ArrayList<>(List.of("Dune", "Emma", "Ulysses")), "Emma");   // second-to-last
    }
}
