public class Nest {
    private int secret() { return 42; }

    class Reader {
        int peek() { return secret(); }   // an inner class calling the outer class's private method
    }

    public static void main(String[] args) {
        Nest shelf = new Nest();
        System.out.println(shelf.secret() + " " + shelf.new Reader().peek());
    }
}
// @javap: -c -v -p
