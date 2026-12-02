import java.net.ServerSocket;

public class WhereIsTheReader {

    public static void main(String[] args) throws Exception {
        ServerSocket server = new ServerSocket(0);           // listen on any free port; no client will ever connect
        Thread reader = new Thread(() -> {
            try { server.accept(); } catch (Exception e) { }  // blocks, waiting for a connection
        }, "reader");
        reader.setDaemon(true);                               // don't keep the JVM alive when main ends
        reader.start();

        // Wait until the reader's top frame is the native accept call.
        while (!inNativeAccept(reader)) Thread.sleep(10);

        System.out.println("reader state: " + reader.getState());
        for (StackTraceElement f : reader.getStackTrace()) {
            if (f.getClassName().startsWith("java.lang.Thread") && f.getMethodName().equals("run")) break;
            System.out.println("    " + f.getClassName() + "." + f.getMethodName()
                    + (f.isNativeMethod() ? "  (native method)" : "  line " + f.getLineNumber()));
        }
    }

    static boolean inNativeAccept(Thread t) {
        StackTraceElement[] stack = t.getStackTrace();
        return stack.length > 0 && stack[0].isNativeMethod() && stack[0].getMethodName().equals("accept");
    }
}
