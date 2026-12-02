import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

/**
 * A browser-like client and a tiny server talking HTTP/1.1 over a real TCP connection
 * on this machine. Both sides print the exact text they receive. Line endings are shown
 * as \r\n so you can see them.
 */
public class RawHttpExchange {

    static String visible(String text) {
        return text.replace("\r\n", "\\r\\n\n");
    }

    public static void main(String[] args) throws Exception {
        // Port 0 = "any free port". The operating system picks one.
        try (ServerSocket server = new ServerSocket(0, 50, InetAddress.getLoopbackAddress())) {

            Thread serverThread = new Thread(() -> {
                try (Socket conn = server.accept()) {                  // wait for a client to connect
                    InputStream in = conn.getInputStream();
                    ByteArrayOutputStream request = new ByteArrayOutputStream();
                    // Read until the empty line that ends the headers (\r\n\r\n).
                    while (!request.toString(StandardCharsets.US_ASCII).endsWith("\r\n\r\n")) {
                        request.write(in.read());
                    }
                    System.out.println("----- SERVER RECEIVED (" + request.size() + " bytes) -----");
                    System.out.print(visible(request.toString(StandardCharsets.US_ASCII)));

                    String body = "Dune by Frank Herbert, 412 pages";
                    String response = "HTTP/1.1 200 OK\r\n"
                            + "Content-Type: text/plain; charset=UTF-8\r\n"
                            + "Content-Length: " + body.getBytes(StandardCharsets.UTF_8).length + "\r\n"
                            + "Connection: close\r\n"
                            + "\r\n"
                            + body;
                    OutputStream out = conn.getOutputStream();
                    out.write(response.getBytes(StandardCharsets.UTF_8));
                    out.flush();
                } catch (Exception e) {
                    throw new RuntimeException(e);
                }
            });
            serverThread.start();

            try (Socket client = new Socket(server.getInetAddress(), server.getLocalPort())) {
                String request = "GET /books/42 HTTP/1.1\r\n"
                        + "Host: bookshelf.local\r\n"
                        + "Accept: text/plain\r\n"
                        + "Connection: close\r\n"
                        + "\r\n";
                client.getOutputStream().write(request.getBytes(StandardCharsets.US_ASCII));
                client.getOutputStream().flush();

                byte[] reply = client.getInputStream().readAllBytes();   // until the server closes
                serverThread.join();
                System.out.println("----- CLIENT RECEIVED (" + reply.length + " bytes) -----");
                System.out.println(visible(new String(reply, StandardCharsets.UTF_8)));
            }
        }
    }
}
