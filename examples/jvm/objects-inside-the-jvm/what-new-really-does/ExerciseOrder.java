public class ExerciseOrder {

    static class Shelf {
        int capacity = 10;

        Shelf() {
            System.out.println("Shelf(): " + label());
        }

        String label() { return "shelf of " + capacity; }
    }

    static class SciFiShelf extends Shelf {
        String genre = "sci-fi";

        SciFiShelf() {
            this(25);
            System.out.println("SciFiShelf(): " + label());
        }

        SciFiShelf(int capacity) {
            System.out.println("SciFiShelf(int): " + label());
            this.capacity = capacity;
        }

        @Override String label() { return genre + " shelf of " + capacity; }
    }

    public static void main(String[] args) {
        new SciFiShelf();
    }
}
