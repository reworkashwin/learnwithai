import com.sun.net.httpserver.HttpServer;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

/**
 * Send "get" (lowercase) to the JDK's built-in HttpServer. Who decides whether it's allowed?
 */
public class LowercaseMethod {

    public static void main(String[] args) throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/books/", exchange -> {
            System.out.println("SERVER: handler called with method \"" + exchange.getRequestMethod() + "\"");
            byte[] body = "Dune".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, body.length);       // this handler accepts anything
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();

        try (Socket s = new Socket(InetAddress.getLoopbackAddress(), server.getAddress().getPort())) {
            OutputStream out = s.getOutputStream();
            out.write("get /books/42 HTTP/1.1\r\nHost: bookshelf.local\r\nConnection: close\r\n\r\n"
                    .getBytes(StandardCharsets.US_ASCII));
            out.flush();
            String reply = new String(s.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            System.out.println("CLIENT: status-line " + reply.substring(0, reply.indexOf("\r\n")));
        }
        server.stop(0);
    }
}
