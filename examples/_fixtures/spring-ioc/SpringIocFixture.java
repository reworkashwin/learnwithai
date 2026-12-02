// @deps: spring-context
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.beans.factory.config.ConfigurableListableBeanFactory;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Lazy;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Repository;
import org.springframework.stereotype.Service;

/**
 * Ground truth for the ioc-container visualization: a real Spring Framework 7.1
 * ApplicationContext building Bookshelf's beans. Every lifecycle callback is logged.
 */
public class SpringIocFixture {

    static void event(String text) { System.out.println(text); }
    static boolean ours(Object bean) { return bean.getClass().getName().startsWith("SpringIocFixture$"); }

    interface PriceCalculator { int price(int pages); }

    @Repository public static class BookRepository {
        public BookRepository() { event("new BookRepository()"); }
        @PostConstruct void init() { event("@PostConstruct BookRepository"); }
        @PreDestroy void close() { event("@PreDestroy BookRepository"); }
    }

    @Primary @Component public static class StandardPrice implements PriceCalculator {
        public StandardPrice() { event("new StandardPrice()"); }
        public int price(int pages) { return pages / 10; }
    }

    @Component public static class DiscountPrice implements PriceCalculator {
        public DiscountPrice() { event("new DiscountPrice()"); }
        public int price(int pages) { return pages / 20; }
    }

    @Service public static class BookService {
        final BookRepository repo; final PriceCalculator prices;
        public BookService(BookRepository repo, PriceCalculator prices) {
            this.repo = repo; this.prices = prices;
            event("new BookService(" + repo.getClass().getSimpleName() + ", " + prices.getClass().getSimpleName() + ")");
        }
        @PostConstruct void init() { event("@PostConstruct BookService"); }
        @PreDestroy void close() { event("@PreDestroy BookService"); }
    }

    @Component public static class BookController {
        final BookService service;
        public BookController(BookService service) { this.service = service; event("new BookController(BookService)"); }
        @PreDestroy void close() { event("@PreDestroy BookController"); }
    }

    @Lazy @Component public static class ReportGenerator {
        public ReportGenerator() { event("new ReportGenerator()  (lazy: created on first use)"); }
    }

    public static class LoggingPostProcessor implements BeanPostProcessor {
        public LoggingPostProcessor() { event("new LoggingPostProcessor()  (BeanPostProcessors are created before ordinary beans)"); }
        @Override public Object postProcessBeforeInitialization(Object bean, String name) throws BeansException {
            if (ours(bean)) event("BeanPostProcessor.before " + name);
            return bean;
        }
        @Override public Object postProcessAfterInitialization(Object bean, String name) throws BeansException {
            if (ours(bean)) event("BeanPostProcessor.after " + name);
            return bean;
        }
    }

    public static class LoggingFactoryPostProcessor implements BeanFactoryPostProcessor {
        @Override public void postProcessBeanFactory(ConfigurableListableBeanFactory bf) throws BeansException {
            for (String n : bf.getBeanDefinitionNames())
                if (bf.getBeanDefinition(n).getBeanClassName() != null && bf.getBeanDefinition(n).getBeanClassName().startsWith("SpringIocFixture$")
                        && !n.contains("PostProcessor"))
                    event("BeanDefinition registered: " + n + (bf.getBeanDefinition(n).isLazyInit() ? " (lazy)" : "") + (bf.getBeanDefinition(n).isPrimary() ? " (primary)" : ""));
        }
    }

    public static void main(String[] args) {
        AnnotationConfigApplicationContext ctx = new AnnotationConfigApplicationContext();
        // In an application, component scanning (@ComponentScan) registers these same classes.
        ctx.register(BookController.class, BookService.class, BookRepository.class, StandardPrice.class,
                DiscountPrice.class, ReportGenerator.class, LoggingPostProcessor.class, LoggingFactoryPostProcessor.class);
        event("refresh() starts");
        ctx.refresh();
        event("refresh() finished: context ready");

        BookController controller = ctx.getBean(BookController.class);
        event("getBean(BookController) returns the same instance: " + (controller == ctx.getBean("springIocFixture.BookController")));
        event("BookService got " + controller.service.prices.getClass().getSimpleName() + " (the @Primary candidate)");
        event("getBean(ReportGenerator) ...");
        ctx.getBean(ReportGenerator.class);

        event("close() starts");
        ctx.close();
        event("close() finished");
    }
}
