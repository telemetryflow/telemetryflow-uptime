import { ParsedFrame } from "../types";

/**
 * Parse a JVM (Java/Kotlin/Scala) stacktrace into frames (spec §5.3). Pure.
 * JVM frames look like:
 *   at com.acme.svc.OrderService.submit(OrderService.java:88)
 *   at com.acme.Main.main(Main.java:12)
 *   at jdk.internal.reflect...(Native Method)
 * The fully-qualified name is split into module (package + class) and function
 * (method). `in_app` is false for JDK / well-known framework packages.
 */
// Optional `module/` prefix (JPMS, e.g. `java.base/java.lang.Thread.run`).
const JVM_FRAME = /^\s*at\s+(?:[\w.]+\/)?([\w$.]+)\.([\w$<>]+)\(([^)]*)\)\s*$/;

const VENDOR_PREFIXES = [
  "java.",
  "javax.",
  "jdk.",
  "sun.",
  "com.sun.",
  "kotlin.",
  "scala.",
  "org.springframework.",
  "org.apache.",
  "org.hibernate.",
  "io.netty.",
];

function isVendor(fqcn: string): boolean {
  return VENDOR_PREFIXES.some((p) => fqcn.startsWith(p));
}

export function parseJavaStack(raw: string): ParsedFrame[] {
  if (!raw) return [];
  const frames: ParsedFrame[] = [];

  for (const line of raw.split("\n")) {
    const m = JVM_FRAME.exec(line);
    if (!m) continue;

    const fqClass = m[1];
    const method = m[2];
    const location = m[3]; // "OrderService.java:88" | "Native Method" | "Unknown Source"

    let filename = location;
    let lineno = 0;
    const loc = /^(.+?):(\d+)$/.exec(location);
    if (loc) {
      filename = loc[1];
      lineno = Number(loc[2]);
    }

    frames.push({
      module: fqClass,
      function: method,
      filename,
      lineno,
      colno: 0,
      in_app: !isVendor(fqClass),
    });
  }

  // JVM lists the throwing frame first; keep source order.
  return frames;
}
