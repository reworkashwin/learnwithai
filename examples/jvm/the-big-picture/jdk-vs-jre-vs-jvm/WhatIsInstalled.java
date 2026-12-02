// @run-on: 21
// @nondeterministic: The path, the module counts and the vendor depend on which JDK build is installed.
import java.lang.module.ModuleFinder;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.spi.ToolProvider;

public class WhatIsInstalled {

    public static void main(String[] args) throws Exception {
        String home = System.getProperty("java.home");
        System.out.println("java.home        : " + home);
        for (String line : Files.readAllLines(Path.of(home, "release")))
            if (line.startsWith("JAVA_VERSION=") || line.startsWith("IMPLEMENTOR=")) System.out.println("release file     : " + line);

        System.out.println("modules in image : " + ModuleFinder.ofSystem().findAll().size() + "   (everything this JDK contains)");
        System.out.println("resolved at start: " + ModuleLayer.boot().modules().size() + "   (the default root modules + what they require)");
        System.out.println("has java.base    : " + ModuleLayer.boot().findModule("java.base").isPresent());
        System.out.println("has jdk.compiler : " + ModuleLayer.boot().findModule("jdk.compiler").isPresent() + "   (javac lives here)");
        for (String tool : new String[] { "javac", "jar", "javap", "jlink", "jdeps" })
            System.out.println("tool " + String.format("%-6s", tool) + "      : " + (ToolProvider.findFirst(tool).isPresent() ? "available" : "missing"));
    }
}
