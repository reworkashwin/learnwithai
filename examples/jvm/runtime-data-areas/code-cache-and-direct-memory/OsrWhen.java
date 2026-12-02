public class OsrWhen {

    static long restock(int shelves) {               // the same method as in CompilationLog
        long books = 0;
        for (int i = 0; i < shelves; i++) books += i % 7;
        return books;
    }

    public static void main(String[] args) {
        long total = 0;
        for (int call = 0; call < 20_000; call++) {
            if (call % 10 == 0 && call <= 100) System.out.println("starting call " + call);
            total += restock(1_000);                   // each call runs the loop only 1,000 times
        }
        System.out.println("total: " + total);
    }
}
// @run-on: 21
// @jvm-flags: -XX:+PrintCompilation
// @stdout-filter: OsrWhen::restock|^starting|^total
// @nondeterministic: compilation runs on background threads, so where its log line lands between the "starting call" lines varies
