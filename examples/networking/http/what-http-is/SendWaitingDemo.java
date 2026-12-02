import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Arrays;
import java.util.concurrent.CountDownLatch;

/**
 * What state is a thread in while HttpClient.send(...) waits for a slow server?
 */
public class SendWaitingDemo {

    // True once the caller is inside HttpClient's send() and has parked (LockSupport.park on its stack).
    static boolean parkedInSend(StackTraceElement[] stack) {
        boolean inSend = Arrays.stream(stack).anyMatch(f -> f.getMethodName().equals("send"));
        boolean parked = Arrays.stream(stack).anyMatch(f -> f.getClassName().equals("java.util.concurrent.locks.LockSupport")
                && f.getMethodName().equals("park"));
        return inSend && parked;
    }

    public static void main(String[] args) throws Exception {
        CountDownLatch release = new CountDownLatch(1);
        HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/slow", exchange -> {
            try {
                release.await();                   // a slow server: don't answer until main says so
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            byte[] body = "done".getBytes();
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();

        HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        HttpRequest request = HttpRequest.newBuilder(
                URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/slow")).build();

        Thread caller = new Thread(() -> {
            try {
                HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
                System.out.println("caller got: " + response.statusCode() + " " + response.body());
            } catch (Exception e) {
                System.out.println("caller failed: " + e);
            }
        }, "caller");
        caller.start();

        while (!parkedInSend(caller.getStackTrace())) {   // wait on the stack, not on the state
            Thread.sleep(10);
        }
        System.out.println("caller state while send() waits: " + caller.getState());
        boolean selectorThread = Thread.getAllStackTraces().keySet().stream()
                .anyMatch(t -> t.getName().endsWith("SelectorManager"));
        System.out.println("HttpClient has its own SelectorManager thread doing the I/O: " + selectorThread);

        release.countDown();                       // let the server answer
        caller.join();
        server.stop(0);
    }
}
