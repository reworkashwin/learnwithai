public class DefaultsTrap {

    static abstract class Notification {
        Notification() {
            // A constructor calling an overridable method: the classic trap.
            System.out.println("in Notification():  " + render());
        }

        abstract String render();
    }

    static class OrderShipped extends Notification {
        private final String orderId;
        private int items = 3;
        private final int maxRetries = 5;                    // a constant variable: javac copies 5 into its uses
        private final String region = String.valueOf("IN");  // final, but NOT a constant expression

        OrderShipped(String orderId) {
            super();
            this.orderId = orderId;
        }

        @Override String render() {
            return "order " + orderId + ", " + items + " items, region " + region + ", retries " + maxRetries;
        }
    }

    public static void main(String[] args) {
        OrderShipped n = new OrderShipped("BK-1042");
        System.out.println("after new:          " + n.render());
    }
}
// @javap: -v -p
