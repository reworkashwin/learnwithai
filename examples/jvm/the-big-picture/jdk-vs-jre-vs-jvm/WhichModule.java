// @run-on: 21
public class WhichModule {
    public static void main(String[] args) {
        System.out.println(String.class.getModule().getName());
        System.out.println(java.sql.Connection.class.getModule().getName());
        System.out.println(java.net.http.HttpClient.class.getModule().getName());
        System.out.println(WhichModule.class.getModule().getName());
    }
}
