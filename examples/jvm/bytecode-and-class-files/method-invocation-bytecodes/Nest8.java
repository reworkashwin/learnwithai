public class Nest8 {
    private int secret() { return 42; }

    class Reader {
        int peek() { return secret(); }   // an inner class calling the outer class's private method
    }

    public static void main(String[] args) {
        Nest8 shelf = new Nest8();
        System.out.println(shelf.secret() + " " + shelf.new Reader().peek());
    }
}
// @javac-flags: --release 8
// @javap
