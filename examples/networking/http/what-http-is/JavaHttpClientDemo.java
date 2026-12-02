import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.TreeMap;

/**
 * The same conversation using real Java APIs: the JDK's built-in HttpServer and
 * java.net.http.HttpClient. The server reports which headers the client really sent.
 */
public class JavaHttpClientDemo {

    public static void main(String[] args) throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/books/", exchange -> {
            System.out.println("SERVER: " + exchange.getRequestMethod() + " " + exchange.getRequestURI()
                    + " " + exchange.getProtocol());
            new TreeMap<>(exchange.getRequestHeaders()).forEach((name, values) -> {
                String value = String.join(", ", values);
                if (name.equalsIgnoreCase("Host")) value = "127.0.0.1:<port chosen at run time>";
                System.out.println("SERVER:   " + name + ": " + value);
            });

            boolean found = exchange.getRequestURI().getPath().equals("/books/42");
            String json = found ? "{\"id\":42,\"title\":\"Dune\",\"pages\":412}" : "{\"error\":\"no such book\"}";
            byte[] body = json.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(found ? 200 : 404, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();

        HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        String base = "http://127.0.0.1:" + server.getAddress().getPort();

        for (String path : new String[] { "/books/42", "/books/999" }) {
            HttpRequest request = HttpRequest.newBuilder(URI.create(base + path))
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            System.out.println("CLIENT: status " + response.statusCode()
                    + ", Content-Type " + response.headers().firstValue("Content-Type").orElse("?")
                    + ", body " + response.body());
            System.out.println();
        }
        server.stop(0);
    }
}
