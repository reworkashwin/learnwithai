// @deps: spring-context
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.stereotype.Component;

/** Ground truth for the failure cases of the ioc-container visualization (real Spring 7.1). */
public class SpringIocErrorsFixture {

    interface PriceCalculator {}
    @Component public static class StandardPrice implements PriceCalculator {}
    @Component public static class DiscountPrice implements PriceCalculator {}
    @Component public static class BookService { public BookService(PriceCalculator prices) {} }

    @Component public static class A { public A(B b) {} }
    @Component public static class B { public B(A a) {} }

    static void attempt(String name, Class<?>... classes) {
        try (AnnotationConfigApplicationContext ctx = new AnnotationConfigApplicationContext(classes)) {
            System.out.println(name + ": started OK");
        } catch (Exception e) {
            Throwable root = e;
            while (root.getCause() != null) root = root.getCause();
            System.out.println(name + ": " + e.getClass().getSimpleName() + " / root cause " + root.getClass().getSimpleName());
            System.out.println("  " + root.getMessage().replaceAll("SpringIocErrorsFixture\\$", "").replaceAll("springIocErrorsFixture\\.", ""));
        }
    }

    public static void main(String[] args) {
        attempt("two candidates, no @Primary", BookService.class, StandardPrice.class, DiscountPrice.class);
        attempt("constructor cycle A -> B -> A", A.class, B.class);
        attempt("no candidate at all", BookService.class);
    }
}
