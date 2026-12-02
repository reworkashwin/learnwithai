import java.util.ArrayList;
import java.util.List;

public class ThisEscape {

    static final List<Subscriber> REGISTRY = new ArrayList<>();

    static class Subscriber {
        Subscriber() {
            REGISTRY.add(this);                 // 'this' escapes before the subclass has run
        }

        String describe() { return "a subscriber"; }
    }

    static class EmailSubscriber extends Subscriber {
        private final String email;

        EmailSubscriber(String email) {
            super();
            if (!email.contains("@")) throw new IllegalArgumentException("not an email address: " + email);
            this.email = email;
        }

        @Override String describe() { return "email subscriber <" + email + ">"; }
    }

    public static void main(String[] args) {
        new EmailSubscriber("priya@bookshelf.example");
        try {
            new EmailSubscriber("rahul");
        } catch (IllegalArgumentException e) {
            System.out.println("constructor threw: " + e.getMessage());
        }
        System.out.println("registry holds " + REGISTRY.size() + " subscribers:");
        for (Subscriber s : REGISTRY) System.out.println("  " + s.describe());
    }
}
