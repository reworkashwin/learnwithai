public class InterfaceInitMore {

    static int log(String what) { System.out.println("    -> " + what); return 1; }

    interface OnlyPrivate {                                   // Java 9+: a private instance method, no default method
        int TRACE = log("OnlyPrivate initialized");
        private int helper() { return 42; }
    }

    interface OnlyStatic {                                    // only a static method
        int TRACE = log("OnlyStatic initialized");
        static String util() { return "util"; }
    }

    static class Audiobook implements OnlyPrivate {
        static { log("Audiobook initialized"); }
    }

    static class Magazine implements OnlyStatic {
        static { log("Magazine initialized"); }
    }

    public static void main(String[] args) {
        System.out.println("1. new Audiobook()  (implements OnlyPrivate: a private instance method)");
        new Audiobook();
        System.out.println("2. new Magazine()  (implements OnlyStatic: only a static method)");
        new Magazine();
        System.out.println("3. OnlyStatic.util()  (calling the interface's static method)");
        OnlyStatic.util();
    }
}
