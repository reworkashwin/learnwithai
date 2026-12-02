import java.util.ArrayList;
import java.util.List;

/** A per-thread area fails for one thread only; the shared heap is still there for everyone else. */
public class OneThreadOverflows {

    static final List<String> catalog = new ArrayList<>();   // one list object, on the shared heap

    static void importCategory(int level) {
        importCategory(level + 1);                            // bug: no base case
    }

    public static void main(String[] args) throws Exception {
        catalog.add("Dune");
        catalog.add("Emma");

        Thread importer = new Thread(() -> {
            catalog.add("Ulysses");                           // the importer uses the shared list...
            importCategory(1);                                // ...then overflows ITS OWN stack
        }, "importer");
        importer.setUncaughtExceptionHandler((t, e) ->
            System.out.println("thread " + t.getName() + " died with " + e.getClass().getName()));
        importer.start();
        importer.join();

        System.out.println("thread main is still running");
        System.out.println("the shared catalog still holds " + catalog);
    }
}
// @run-on: 21
