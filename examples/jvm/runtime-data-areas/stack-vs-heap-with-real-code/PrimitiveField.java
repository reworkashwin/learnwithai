public class PrimitiveField {

    static class Counter {
        int value;          // a primitive, but it lives inside the object
    }

    static void increment(Counter c) {
        c.value++;          // follows the reference, changes the object
    }

    static void increment(int v) {
        v++;                // changes only this method's own copy
    }

    public static void main(String[] args) {
        Counter counter = new Counter();
        int plain = 0;

        increment(counter);
        increment(plain);

        System.out.println("counter.value = " + counter.value);
        System.out.println("plain         = " + plain);
    }
}
