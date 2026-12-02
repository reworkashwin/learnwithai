import java.net.InetAddress;
import java.net.ServerSocket;
import java.util.Arrays;

public class WaitingThread {

    // True once the thread is inside ServerSocket.accept() and its top frame is native (OS) code.
    static boolean waitingInNativeAccept(StackTraceElement[] stack) {
        return stack.length > 0 && stack[0].isNativeMethod()
                && Arrays.stream(stack).anyMatch(f -> f.getClassName().equals("java.net.ServerSocket")
                        && f.getMethodName().equals("accept"));
    }

    public static void main(String[] args) throws Exception {
        try (ServerSocket server = new ServerSocket(0, 50, InetAddress.getLoopbackAddress())) {
            Thread waiter = new Thread(() -> {
                try {
                    server.accept();            // blocks: no client will ever connect
                } catch (Exception closed) {
                    System.out.println("accept() ended with: " + closed);
                }
            }, "http-acceptor");
            waiter.start();

            StackTraceElement[] stack = waiter.getStackTrace();
            while (!waitingInNativeAccept(stack)) {   // wait until it really is waiting inside accept()
                Thread.sleep(10);
                stack = waiter.getStackTrace();
            }
            System.out.println(waiter.getName() + " state while waiting in accept(): " + waiter.getState());
            System.out.println("its stack, from the top down to ServerSocket.accept():");
            for (StackTraceElement frame : stack) {
                System.out.println("  at " + frame);
                if (frame.getClassName().equals("java.net.ServerSocket") && frame.getMethodName().equals("accept")) break;
            }
        }                                        // closing the server socket wakes the thread up
    }
}
