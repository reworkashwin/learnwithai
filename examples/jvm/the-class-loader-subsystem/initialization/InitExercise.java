public class InitExercise {
    static class A { static { System.out.println("A"); } static int x = 1; }
    static class B extends A {
        static { System.out.println("B"); }
        static int y = 2;
        static void hello() { System.out.println("hello"); }
    }

    public static void main(String[] args) {
        System.out.println(B.x);
        B.hello();
        System.out.println(B.y);
    }
}
