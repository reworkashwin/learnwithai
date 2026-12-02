import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.TreeMap;

/**
 * The same GET as JavaHttpClientDemo, but WITHOUT .version(HTTP_1_1).
 * The server prints the names of the headers it received.
 */
public class DefaultVersionDemo {

    public static void main(String[] args) throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/books/", exchange -> {
            System.out.println("SERVER: " + exchange.getRequestMethod() + " " + exchange.getRequestURI()
                    + " " + exchange.getProtocol());
            System.out.println("SERVER: header names " + new TreeMap<>(exchange.getRequestHeaders()).keySet());
            System.out.println("SERVER: Upgrade = " + exchange.getRequestHeaders().getFirst("Upgrade"));
            System.out.println("SERVER: Connection = " + exchange.getRequestHeaders().getFirst("Connection"));
            byte[] body = "{\"id\":42}".getBytes();
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();

        HttpClient client = HttpClient.newHttpClient();   // no version pinned
        System.out.println("CLIENT: preferred version " + client.version());
        HttpRequest request = HttpRequest.newBuilder(
                URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/books/42")).build();
        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
        System.out.println("CLIENT: status " + response.statusCode() + ", version actually used " + response.version());
        server.stop(0);
    }
}
