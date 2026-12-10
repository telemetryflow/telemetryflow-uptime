import {
  parseJsStack,
  parsePythonStack,
  parseJavaStack,
  parseGoStack,
  parseRubyStack,
  parsePhpStack,
  parseNativeStack,
  parseDotnetStack,
  normalizeLanguage,
  detectLanguage,
  parseStacktrace,
} from "../stacktrace";

describe("stacktrace parsers (spec §5.3)", () => {
  describe("javascript / V8", () => {
    const raw = [
      "Error: boom",
      "    at submit (/app/src/order.js:42:15)",
      "    at /app/src/index.js:10:3",
      "    at Object.<anonymous> (/app/node_modules/express/lib/router.js:5:1)",
    ].join("\n");

    it("parses functions, files, line/col and in_app", () => {
      const frames = parseJsStack(raw);
      expect(frames).toHaveLength(3);
      expect(frames[0]).toMatchObject({
        function: "submit",
        filename: "/app/src/order.js",
        lineno: 42,
        colno: 15,
        in_app: true,
      });
      expect(frames[1].function).toBe("<anonymous>");
      expect(frames[2].in_app).toBe(false); // node_modules
    });

    it("parses the Firefox fn@file form", () => {
      const frames = parseJsStack("submit@/app/src/order.js:42:15");
      expect(frames[0]).toMatchObject({ function: "submit", lineno: 42, colno: 15 });
    });
  });

  describe("python", () => {
    const raw = [
      "Traceback (most recent call last):",
      '  File "/app/main.py", line 10, in <module>',
      "    run()",
      '  File "/app/svc/order.py", line 42, in submit',
      '    raise ValueError("boom")',
      '  File "/usr/lib/python3.11/json/__init__.py", line 5, in loads',
    ].join("\n");

    it("parses frames innermost-first and flags site/stdlib as not in_app", () => {
      const frames = parsePythonStack(raw);
      expect(frames).toHaveLength(3);
      // reversed → innermost (json stdlib) first
      expect(frames[0].filename).toContain("json/__init__.py");
      expect(frames[0].in_app).toBe(false);
      const order = frames.find((f) => f.filename.endsWith("order.py"))!;
      expect(order).toMatchObject({ function: "submit", lineno: 42, in_app: true });
    });
  });

  describe("java / JVM", () => {
    const raw = [
      "java.lang.RuntimeException: boom",
      "\tat com.acme.OrderService.submit(OrderService.java:88)",
      "\tat com.acme.Main.main(Main.java:12)",
      "\tat java.base/java.lang.Thread.run(Thread.java:829)",
    ].join("\n");

    it("splits package/class from method, handles the JPMS module prefix", () => {
      const frames = parseJavaStack(raw);
      expect(frames).toHaveLength(3);
      expect(frames[0]).toMatchObject({
        module: "com.acme.OrderService",
        function: "submit",
        filename: "OrderService.java",
        lineno: 88,
        in_app: true,
      });
      expect(frames[2].module).toBe("java.lang.Thread");
      expect(frames[2].in_app).toBe(false); // java.* vendor
    });
  });

  describe("go", () => {
    const raw = [
      "panic: boom",
      "",
      "goroutine 1 [running]:",
      "main.(*Server).handle(0xc0000b4000)",
      "\t/app/server/handler.go:88 +0x1a5",
      "main.main()",
      "\t/app/main.go:12 +0x1d",
      "runtime.goexit()",
      "\t/usr/local/go/src/runtime/asm_amd64.s:1571 +0x1",
    ].join("\n");

    it("pairs func + file:line lines and keeps receiver methods", () => {
      const frames = parseGoStack(raw);
      expect(frames).toHaveLength(3);
      expect(frames[0]).toMatchObject({
        function: "main.(*Server).handle",
        module: "main",
        filename: "/app/server/handler.go",
        lineno: 88,
        in_app: true,
      });
      expect(frames[2].in_app).toBe(false); // GOROOT
    });
  });

  describe("ruby", () => {
    const raw = [
      "/app/services/order.rb:42:in `submit'",
      "/app/controllers/orders_controller.rb:18:in `create'",
      "/usr/local/rvm/gems/ruby-3.0/gems/rails.rb:5:in `call'",
    ].join("\n");

    it("parses file:line:in `method' and flags gems as not in_app", () => {
      const frames = parseRubyStack(raw);
      expect(frames).toHaveLength(3);
      expect(frames[0]).toMatchObject({ function: "submit", lineno: 42, in_app: true });
      expect(frames[2].in_app).toBe(false);
    });
  });

  describe("php", () => {
    const raw = [
      "#0 /var/www/app/src/OrderService.php(88): App\\OrderService->submit()",
      "#1 /var/www/app/vendor/laravel/framework/Router.php(200): App\\Router->dispatch(Array)",
      "#2 /var/www/app/public/index.php(12): require()",
      "#3 {main}",
    ].join("\n");

    it("parses #N path(line): Class->method and splits module/function", () => {
      const frames = parsePhpStack(raw);
      expect(frames).toHaveLength(3); // {main} skipped
      expect(frames[0]).toMatchObject({
        module: "App\\OrderService",
        function: "submit",
        filename: "/var/www/app/src/OrderService.php",
        lineno: 88,
        in_app: true,
      });
      expect(frames[1].in_app).toBe(false); // /vendor/
    });
  });

  describe("native C / C++ (GDB)", () => {
    const raw = [
      "#0  0x00005555 in Order::submit(int) at /app/src/order.cpp:42",
      "#1  0x00005560 in main () at /app/src/main.cpp:12",
      "#2  0x00007ffff in __libc_start_main at /usr/lib/libc.so:100",
    ].join("\n");

    it("parses symbol/file:line and splits C++ namespaces", () => {
      const frames = parseNativeStack(raw);
      expect(frames).toHaveLength(3);
      expect(frames[0]).toMatchObject({
        module: "Order",
        function: "submit",
        filename: "/app/src/order.cpp",
        lineno: 42,
        in_app: true,
      });
      expect(frames[1].function).toBe("main");
      expect(frames[2].in_app).toBe(false); // /usr/lib
    });
  });

  describe(".NET / C#", () => {
    const raw = [
      "System.Exception: boom",
      "   at MyApp.Services.OrderService.Submit(Int32 id) in C:\\src\\MyApp\\OrderService.cs:line 88",
      "   at MyApp.Program.Main(String[] args) in /src/Program.cs:line 12",
      "   at System.Runtime.CompilerServices.TaskAwaiter.GetResult()",
    ].join("\n");

    it("splits namespace/method, reads file:line, flags System.* vendor", () => {
      const frames = parseDotnetStack(raw);
      expect(frames).toHaveLength(3);
      expect(frames[0]).toMatchObject({
        module: "MyApp.Services.OrderService",
        function: "Submit",
        lineno: 88,
        in_app: true,
      });
      expect(frames[2]).toMatchObject({ function: "GetResult", filename: "", in_app: false });
    });
  });

  describe("empty / garbage input", () => {
    it("returns [] for every parser", () => {
      for (const p of [
        parseJsStack,
        parsePythonStack,
        parseJavaStack,
        parseGoStack,
        parseRubyStack,
        parsePhpStack,
        parseNativeStack,
        parseDotnetStack,
      ]) {
        expect(p("")).toEqual([]);
        expect(p("not a stacktrace at all")).toEqual([]);
      }
    });
  });

  describe("normalizeLanguage", () => {
    it("maps SDK language hints, incl. TypeScript→javascript and .NET→csharp", () => {
      expect(normalizeLanguage("typescript")).toBe("javascript");
      expect(normalizeLanguage("nodejs")).toBe("javascript");
      expect(normalizeLanguage("python")).toBe("python");
      expect(normalizeLanguage("kotlin")).toBe("java");
      expect(normalizeLanguage("golang")).toBe("go");
      expect(normalizeLanguage("ruby")).toBe("ruby");
      expect(normalizeLanguage("php")).toBe("php");
      expect(normalizeLanguage("dotnet")).toBe("csharp");
      expect(normalizeLanguage("c#")).toBe("csharp");
      expect(normalizeLanguage("c++")).toBe("cpp");
      expect(normalizeLanguage("c")).toBe("c");
      expect(normalizeLanguage(undefined)).toBe("unknown");
    });
  });

  describe("detectLanguage + parseStacktrace dispatch", () => {
    it("sniffs each language from the raw shape", () => {
      expect(detectLanguage('  File "/a.py", line 1, in f')).toBe("python");
      expect(detectLanguage("/a.rb:1:in `f'")).toBe("ruby");
      expect(detectLanguage("#0 /a.php(1): A->b()")).toBe("php");
      expect(detectLanguage("   at N.C.M() in /a.cs:line 1")).toBe("csharp");
      expect(detectLanguage("#0 0x1 in f() at /a.cpp:1")).toBe("cpp");
      expect(detectLanguage("\tat com.acme.C.m(C.java:1)")).toBe("java");
      expect(detectLanguage("    at f (/a.js:1:2)")).toBe("javascript");
      expect(detectLanguage("")).toBe("unknown");
    });

    it("uses the explicit hint over detection and returns frames", () => {
      const r = parseStacktrace("    at f (/app/a.js:1:2)", "javascript");
      expect(r.language).toBe("javascript");
      expect(r.frames).toHaveLength(1);
    });

    it("falls back to JS for an unknown-but-V8-ish trace", () => {
      const r = parseStacktrace("    at f (/app/a.js:1:2)");
      expect(r.language).toBe("javascript");
    });
  });
});
