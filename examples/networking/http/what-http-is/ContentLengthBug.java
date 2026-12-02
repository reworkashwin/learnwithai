import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;

/**
 * A hand-rolled server that sets Content-Length from title.length() (characters)
 * instead of the number of UTF-8 bytes. What do clients see?
 */
public class ContentLengthBug {

    static final String JSON = "{\"title\":\"Les Misérables\"}";

    // Reads one request's header section (up to the empty line). Returns false at end of stream.
    static boolean readHeaders(InputStream in) throws IOException {
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        while (!buf.toString(StandardCharsets.US_ASCII).endsWith("\r\n\r\n")) {
            int b = in.read();
            if (b == -1) return false;
            buf.write(b);
        }
        return true;
    }

    // The buggy server: serves every request on a connection (keep-alive), one thread per connection.
    static void serve(Socket conn) {
        try (conn) {
            InputStream in = conn.getInputStream();
            OutputStream out = conn.getOutputStream();
            while (readHeaders(in)) {
                byte[] body = JSON.getBytes(StandardCharsets.UTF_8);
                String head = "HTTP/1.1 200 OK\r\n"
                        + "Content-Type: application/json; charset=UTF-8\r\n"
                        + "Content-Length: " + JSON.length() + "\r\n"        // BUG: characters, not bytes
                        + "\r\n";
                out.write(head.getBytes(StandardCharsets.US_ASCII));
                out.write(body);
                out.flush();
            }
        } catch (IOException ignored) {
        }
    }

    public static void main(String[] args) throws Exception {
        System.out.println("Content-Length header: " + JSON.length()
                + ", bytes actually sent: " + JSON.getBytes(StandardCharsets.UTF_8).length);

        try (ServerSocket server = new ServerSocket(0, 50, InetAddress.getLoopbackAddress())) {
            Thread acceptor = new Thread(() -> {
                try {
                    while (true) {
                        Socket conn = server.accept();
                        Thread t = new Thread(() -> serve(conn));
                        t.setDaemon(true);
                        t.start();
                    }
                } catch (IOException closed) {
                }
            });
            acceptor.setDaemon(true);
            acceptor.start();
            int port = server.getLocalPort();

            // 1. Java's HttpClient: trusts Content-Length, reads exactly that many bytes.
            HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
            HttpResponse<String> response = client.send(
                    HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/books/7")).build(),
                    HttpResponse.BodyHandlers.ofString());
            System.out.println("HttpClient: status " + response.statusCode() + ", no exception");
            System.out.println("HttpClient body: " + response.body());

            // 2. A keep-alive client that sends two requests on ONE connection.
            try (Socket s = new Socket(InetAddress.getLoopbackAddress(), port)) {
                InputStream in = s.getInputStream();
                OutputStream out = s.getOutputStream();
                String request = "GET /books/7 HTTP/1.1\r\nHost: bookshelf.local\r\n\r\n";

                out.write(request.getBytes(StandardCharsets.US_ASCII));
                out.flush();
                readHeaders(in);
                byte[] first = in.readNBytes(JSON.length());               // what Content-Length promised
                System.out.println("1st body on the connection: " + new String(first, StandardCharsets.UTF_8));

                out.write(request.getBytes(StandardCharsets.US_ASCII));
                out.flush();
                ByteArrayOutputStream line = new ByteArrayOutputStream();
                while (!line.toString(StandardCharsets.US_ASCII).endsWith("\r\n")) {
                    line.write(in.read());
                }
                String statusLine = line.toString(StandardCharsets.UTF_8).replace("\r\n", "");
                System.out.println("2nd status-line as read:    " + statusLine);
                System.out.println("starts with \"HTTP/1.1\"?    " + statusLine.startsWith("HTTP/1.1"));
            }
        }
    }
}
