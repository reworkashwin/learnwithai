// @deps: tomcat
import jakarta.servlet.ServletConfig;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.apache.catalina.Context;
import org.apache.catalina.Wrapper;
import org.apache.catalina.startup.Tomcat;

/**
 * Ground truth for the servlet-lifecycle visualization: a real embedded Tomcat 11
 * (Jakarta Servlet 6.1) calling a servlet's lifecycle methods. Every call is logged.
 */
public class ServletLifecycleFixture {

    static final Set<String> workerThreads = ConcurrentHashMap.newKeySet();

    static void event(String text) {
        System.out.println(text);
    }

    public static class BookServlet extends HttpServlet {
        public BookServlet() { event("BookServlet: constructor (container creates the instance)"); }

        @Override public void init(ServletConfig config) throws ServletException {
            super.init(config);
            event("BookServlet: init(ServletConfig) servlet-name=" + config.getServletName());
        }

        @Override protected void service(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
            workerThreads.add(Thread.currentThread().getName());
            event("BookServlet: service(" + req.getMethod() + " " + req.getRequestURI() + ")");
            super.service(req, resp);                       // HttpServlet dispatches on the method
        }

        @Override protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
            event("BookServlet: doGet");
            resp.setContentType("text/plain");
            resp.getWriter().write("Dune");
        }

        @Override protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws IOException {
            event("BookServlet: doPost");
            resp.setStatus(201);
        }

        @Override public void destroy() { event("BookServlet: destroy()"); }
    }

    public static class HealthServlet extends HttpServlet {
        public HealthServlet() { event("HealthServlet: constructor"); }
        @Override public void init() { event("HealthServlet: init() (load-on-startup=1)"); }
        @Override protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException { resp.getWriter().write("UP"); }
        @Override public void destroy() { event("HealthServlet: destroy()"); }
    }

    static void send(HttpClient client, String method, int port, String path) throws Exception {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
        b = method.equals("POST") ? b.POST(HttpRequest.BodyPublishers.ofString("title=Emma")) : b.GET();
        event("CLIENT: " + method + " " + path);
        HttpResponse<String> r = client.send(b.build(), HttpResponse.BodyHandlers.ofString());
        event("CLIENT: <- " + r.statusCode() + (r.body().isEmpty() ? "" : " " + r.body()));
    }

    @SuppressWarnings("deprecation")
    public static void main(String[] args) throws Exception {
        java.util.logging.LogManager.getLogManager().reset();   // keep Tomcat's own logging quiet

        Tomcat tomcat = new Tomcat();
        tomcat.setBaseDir(Files.createTempDirectory("bj-tomcat").toString());
        tomcat.setPort(0);
        Context ctx = tomcat.addContext("", null);
        ctx.setParentClassLoader(ServletLifecycleFixture.class.getClassLoader());

        Wrapper books = Tomcat.addServlet(ctx, "books", BookServlet.class.getName());  // default: lazy
        ctx.addServletMappingDecoded("/books", "books", false);
        Wrapper health = Tomcat.addServlet(ctx, "health", HealthServlet.class.getName());
        health.setLoadOnStartup(1);                                                    // eager
        ctx.addServletMappingDecoded("/health", "health", false);

        event("CONTAINER: start");
        tomcat.getConnector();
        tomcat.start();
        event("CONTAINER: started");
        int port = tomcat.getConnector().getLocalPort();

        HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        send(client, "GET", port, "/books");
        send(client, "GET", port, "/books");
        send(client, "POST", port, "/books");
        send(client, "GET", port, "/health");

        event("CONTAINER: stop");
        tomcat.stop();
        tomcat.destroy();
        event("CONTAINER: stopped");
        event("INFO: requests were handled by " + workerThreads.size() + " pooled worker thread(s), named like \""
                + workerThreads.iterator().next().replaceAll("\\d+$", "N").replaceAll("-\\d+-", "-N-") + "\"");
    }
}
