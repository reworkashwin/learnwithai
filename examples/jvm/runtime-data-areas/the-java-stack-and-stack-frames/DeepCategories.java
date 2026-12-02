import java.util.ArrayDeque;
import java.util.Deque;

/** A very deep category chain: recursion runs out of stack, a loop with a heap-allocated to-do list does not. */
public class DeepCategories {

    static class Category {
        final Category child;                         // null for the deepest category
        Category(Category child) { this.child = child; }
    }

    static int depthRecursive(Category c) {
        return c.child == null ? 1 : 1 + depthRecursive(c.child);   // one frame per level
    }

    static int depthWithLoop(Category root) {
        Deque<Category> toVisit = new ArrayDeque<>();  // the "stack" is now an object on the heap
        toVisit.push(root);
        int levels = 0;
        while (!toVisit.isEmpty()) {
            Category c = toVisit.pop();
            levels++;
            if (c.child != null) toVisit.push(c.child);
        }
        return levels;
    }

    public static void main(String[] args) {
        Category root = null;
        for (int i = 0; i < 1_000_000; i++) root = new Category(root);   // a chain one million levels deep

        try {
            System.out.println("recursive: " + depthRecursive(root));
        } catch (StackOverflowError e) {
            System.out.println("recursive: StackOverflowError");
        }
        System.out.println("loop:      " + depthWithLoop(root));
    }
}
// @run-on: 21
