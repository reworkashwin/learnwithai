// @deps: spring-context spring-webmvc tomcat
import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import org.apache.catalina.Context;
import org.apache.catalina.startup.Tomcat;
import org.apache.tomcat.util.descriptor.web.FilterDef;
import org.apache.tomcat.util.descriptor.web.FilterMap;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import org.springframework.web.servlet.DispatcherServlet;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.ModelAndView;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Ground truth for the dispatcher-servlet visualization: real Spring MVC 7.1 inside a
 * real embedded Tomcat 11. A filter, an interceptor and the controller log the order
 * in which they are called for three requests.
 */
public class SpringMvcFixture {

    static void event(String text) { System.out.println(text); }

    public record Book(int id, String title, int pages) {}

    public static class BookNotFound extends RuntimeException {
        BookNotFound(int id) { super("No book " + id); }
    }

    @RestController public static class BookController {
        @GetMapping("/books/{id}")
        public Book book(@PathVariable("id") int id) {
            event("  BookController.book(id=" + id + ")");
            if (id != 42) throw new BookNotFound(id);
            return new Book(42, "Dune", 412);
        }
    }

    @RestControllerAdvice public static class Errors {
        @ExceptionHandler(BookNotFound.class)
        @ResponseStatus(HttpStatus.NOT_FOUND)
        public String notFound(BookNotFound e) {
            event("  @ExceptionHandler notFound(" + e.getMessage() + ")");
            return "{\"error\":\"" + e.getMessage() + "\"}";
        }
    }

    public static class LoggingInterceptor implements HandlerInterceptor {
        @Override public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
            event("  Interceptor.preHandle (handler: " + handler.toString().replaceAll("^.*\\$", "").replaceAll("\\(.*$", "()") + ")");
            return true;
        }
        @Override public void postHandle(HttpServletRequest req, HttpServletResponse res, Object handler, ModelAndView mv) {
            event("  Interceptor.postHandle");
        }
        @Override public void afterCompletion(HttpServletRequest req, HttpServletResponse res, Object handler, Exception ex) {
            event("  Interceptor.afterCompletion" + (ex != null ? " (exception: " + ex.getClass().getSimpleName() + ")" : ""));
        }
    }

    @Configuration @EnableWebMvc public static class WebConfig implements WebMvcConfigurer {
        @Override public void addInterceptors(InterceptorRegistry registry) { registry.addInterceptor(new LoggingInterceptor()); }
    }

    public static class LoggingFilter implements Filter {
        @Override public void doFilter(ServletRequest req, ServletResponse res, FilterChain chain) throws IOException, ServletException {
            HttpServletRequest r = (HttpServletRequest) req;
            event("  Filter: before " + r.getMethod() + " " + r.getRequestURI());
            chain.doFilter(req, res);
            event("  Filter: after (status " + ((HttpServletResponse) res).getStatus() + ")");
        }
    }

    @SuppressWarnings("deprecation")
    public static void main(String[] args) throws Exception {
        java.util.logging.LogManager.getLogManager().reset();

        AnnotationConfigWebApplicationContext spring = new AnnotationConfigWebApplicationContext();
        spring.register(WebConfig.class, BookController.class, Errors.class);

        Tomcat tomcat = new Tomcat();
        tomcat.setBaseDir(Files.createTempDirectory("bj-mvc").toString());
        tomcat.setPort(0);
        Context ctx = tomcat.addContext("", null);
        ctx.setParentClassLoader(SpringMvcFixture.class.getClassLoader());

        FilterDef fd = new FilterDef();
        fd.setFilterName("logging");
        fd.setFilter(new LoggingFilter());
        ctx.addFilterDef(fd);
        FilterMap fm = new FilterMap();
        fm.setFilterName("logging");
        fm.addURLPattern("/*");
        ctx.addFilterMap(fm);

        DispatcherServlet dispatcher = new DispatcherServlet(spring);
        Tomcat.addServlet(ctx, "dispatcher", dispatcher).setLoadOnStartup(1);
        ctx.addServletMappingDecoded("/", "dispatcher", false);

        tomcat.getConnector();
        tomcat.start();
        int port = tomcat.getConnector().getLocalPort();
        HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();

        for (String path : new String[] { "/books/42", "/books/999", "/authors/7", "/books/abc" }) {
            event("CLIENT: GET " + path);
            HttpResponse<String> r = client.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                    .header("Accept", "application/json").GET().build(), HttpResponse.BodyHandlers.ofString());
            String body = r.body().length() > 90 ? r.body().substring(0, 90) + "…" : r.body();
            event("CLIENT: <- " + r.statusCode() + " " + r.headers().firstValue("Content-Type").orElse("(no content type)") + " " + body);
        }
        tomcat.stop();
        tomcat.destroy();
    }
}
