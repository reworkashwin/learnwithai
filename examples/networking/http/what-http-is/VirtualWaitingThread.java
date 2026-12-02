import java.net.InetAddress;
import java.net.ServerSocket;
import java.util.Arrays;

public class VirtualWaitingThread {

    // True once the thread is inside ServerSocket.accept() and has parked (its stack shows VirtualThread.park).
    static boolean parkedInAccept(StackTraceElement[] stack) {
        boolean inAccept = Arrays.stream(stack).anyMatch(f -> f.getClassName().equals("java.net.ServerSocket")
                && f.getMethodName().equals("accept"));
        boolean parked = Arrays.stream(stack).anyMatch(f -> f.getClassName().equals("java.lang.VirtualThread")
                && f.getMethodName().equals("park"));
        return inAccept && parked;
    }

    public static void main(String[] args) throws Exception {
        Thread waiter;
        try (ServerSocket server = new ServerSocket(0, 50, InetAddress.getLoopbackAddress())) {
            // Same experiment as WaitingThread, but the waiter is a virtual thread (Java 21).
            waiter = Thread.ofVirtual().name("virtual-acceptor").start(() -> {
                try {
                    server.accept();
                } catch (Exception closed) {
                    System.out.println("accept() ended with: " + closed);
                }
            });

            while (!parkedInAccept(waiter.getStackTrace())) {   // wait on the stack, not on the state
                Thread.sleep(10);
            }
            System.out.println(waiter.getName() + " state while waiting in accept(): " + waiter.getState());
            System.out.println("is it a virtual thread? " + waiter.isVirtual());
        }                                        // closing the server socket wakes the thread up
        waiter.join();                           // wait until it has printed how accept() ended
    }
}
