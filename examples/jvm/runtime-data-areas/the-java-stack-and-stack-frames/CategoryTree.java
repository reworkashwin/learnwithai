import java.util.List;

/** Recursion with a base case: each call pushes a frame, each return pops one. */
public class CategoryTree {

    record Category(String name, List<Category> children) {}

    static int countBooks(Category c, String indent) {
        int frames = StackWalker.getInstance().walk(s -> (int) s.count());
        System.out.println(indent + "enter " + c.name() + "   (frames on the stack: " + frames + ")");
        int total = 1;                                    // count this category's own shelf
        for (Category child : c.children()) {
            total += countBooks(child, indent + "  ");    // push a new frame for the child
        }
        System.out.println(indent + "leave " + c.name() + " -> returns " + total);
        return total;                                     // this frame is popped; total travels back
    }

    public static void main(String[] args) {
        Category scifi = new Category("Sci-Fi", List.of());
        Category fiction = new Category("Fiction", List.of(scifi));
        Category history = new Category("History", List.of());
        Category books = new Category("Books", List.of(fiction, history));
        System.out.println("total shelves: " + countBooks(books, ""));
    }
}
// @run-on: 21
