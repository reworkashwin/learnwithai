public class ThroughNative {

    static class Rules {
        static {   // the static initializer (<clinit>) runs when Class.forName initializes Rules
            StackWalker.getInstance().forEach(frame ->
                    System.out.println((frame.isNativeMethod() ? "  native  " : "  Java    ")
                            + frame.getClassName() + "." + frame.getMethodName()
                            + "  (bytecode index " + frame.getByteCodeIndex() + ")"));
        }
    }

    public static void main(String[] args) throws Exception {
        Class.forName("ThroughNative$Rules");   // Java -> native (forName0, C++ in the JVM) -> Java (<clinit>)
    }
}
// @run-on: 21
