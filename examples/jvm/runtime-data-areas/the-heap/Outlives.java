import java.util.ArrayList;
import java.util.List;

/** An object outlives the method (and the frame) that created it. */
public class Outlives {

    record Book(String title, int pages) {}

    static final List<Book> shelf = new ArrayList<>();

    static Book receiveDelivery(String title, int pages) {
        Book arrived = new Book(title, pages);        // the object goes to the heap; 'arrived' is a local
        shelf.add(arrived);                           // the shelf (on the heap) now refers to it too
        return arrived;                               // receiveDelivery's frame is discarded here
    }

    public static void main(String[] args) {
        Book first = receiveDelivery("Dune", 412);
        receiveDelivery("Emma", 474);                 // return value ignored: only the shelf refers to it

        System.out.println("main got back: " + first);
        System.out.println("the shelf holds: " + shelf);
        System.out.println("same object as on the shelf? " + (first == shelf.get(0)));
    }
}
// @run-on: 21
