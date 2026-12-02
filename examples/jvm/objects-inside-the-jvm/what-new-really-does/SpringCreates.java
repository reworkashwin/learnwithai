import org.springframework.context.annotation.AnnotationConfigApplicationContext;

public class SpringCreates {

    public static class CatalogService {
        private final String source = "postgres";

        public CatalogService() {
            System.out.println("CatalogService() runs, source=" + source + ". Who called this constructor?");
            StackWalker.getInstance(StackWalker.Option.SHOW_REFLECT_FRAMES).walk(frames -> frames
                    .skip(1)
                    .filter(f -> f.getClassName().startsWith("org.springframework.beans.BeanUtils")
                            || f.getClassName().startsWith("java.lang.reflect.Constructor"))
                    .map(f -> "  " + f.getClassName() + "." + f.getMethodName())
                    .distinct()
                    .toList())
                .forEach(System.out::println);
        }
    }

    public static void main(String[] args) {
        try (var ctx = new AnnotationConfigApplicationContext()) {
            ctx.registerBean(CatalogService.class);
            ctx.refresh();
            System.out.println("bean ready: " + (ctx.getBean(CatalogService.class) != null));
        }
    }
}
// @deps: spring-context
