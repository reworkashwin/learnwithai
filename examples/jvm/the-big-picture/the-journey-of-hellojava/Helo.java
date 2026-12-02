// @run-on: 21
// @expect-exit: 1
// The file is Helo.java, but the class inside is Hello: javac writes Hello.class,
// and then we run "java Helo", as if we had mistyped the class name.
class Hello {
    public static void main(String[] args) {
        System.out.println("Hello, Bookshelf!");
    }
}
