public class Holder {

    static class Config {
        Config() { System.out.println("    (expensive Config created)"); }
        String region() { return "ap-south-1"; }
    }

    static class Settings {
        static { System.out.println("    (Settings initialized: Config not created yet)"); }
        static String appName() { return "Bookshelf"; }

        // The holder idiom: Config is created when ConfigHolder is initialized,
        // and ConfigHolder is initialized only when config() first runs.
        private static class ConfigHolder { static final Config INSTANCE = new Config(); }
        static Config config() { return ConfigHolder.INSTANCE; }
    }

    public static void main(String[] args) {
        System.out.println("1. Settings.appName()");
        System.out.println("   " + Settings.appName());
        System.out.println("2. Settings.config()");
        System.out.println("   " + Settings.config().region());
        System.out.println("3. Settings.config() again");
        System.out.println("   same instance? " + (Settings.config() == Settings.config()));
    }
}
