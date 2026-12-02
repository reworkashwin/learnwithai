import java.util.Arrays;

/** Which inner classes keep a hidden reference to their outer object? Ask reflection, and javap. */
public class InnerClassFields {
    static class Report {
        final byte[] rows = new byte[1_000_000];
        class UsesOuter implements Runnable { public void run() { rows[0] = 1; } }   // reads Report.this.rows
        class IgnoresOuter implements Runnable { public void run() {} }            // never touches Report.this
        static class StaticNested implements Runnable { public void run() {} }
    }

    public static void main(String[] args) {
        for (Class<?> c : new Class<?>[] {Report.UsesOuter.class, Report.IgnoresOuter.class, Report.StaticNested.class})
            System.out.println(c.getSimpleName() + " fields: " + Arrays.toString(c.getDeclaredFields()));
    }
}
// @run-on: 21
