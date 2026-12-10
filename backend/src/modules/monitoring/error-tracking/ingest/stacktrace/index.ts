import { ParsedFrame, StackLanguage } from "../types";
import { parseJsStack } from "./jsStackParser";
import { parsePythonStack } from "./pythonStackParser";
import { parseJavaStack } from "./javaStackParser";
import { parseGoStack } from "./goStackParser";
import { parseRubyStack } from "./rubyStackParser";
import { parsePhpStack } from "./phpStackParser";
import { parseNativeStack } from "./nativeStackParser";
import { parseDotnetStack } from "./dotnetStackParser";

export {
  parseJsStack,
  parsePythonStack,
  parseJavaStack,
  parseGoStack,
  parseRubyStack,
  parsePhpStack,
  parseNativeStack,
  parseDotnetStack,
};

/**
 * Normalize an OTEL `telemetry.sdk.language` (or a free-form hint) to a
 * StackLanguage. Pure. TypeScript → "javascript" (shared V8 stack shape);
 * .NET → "csharp"; plain "c"/"cpp" map to the native parser.
 */
export function normalizeLanguage(hint: string | undefined): StackLanguage {
  const h = (hint ?? "").toLowerCase();
  if (h.includes("typescript") || h === "ts") return "javascript";
  if (h.includes("javascript") || h.includes("node") || h === "js") return "javascript";
  if (h.includes("python") || h === "py") return "python";
  if (h.includes("kotlin") || h.includes("scala") || h.includes("java") || h === "jvm")
    return "java";
  if (h === "go" || h.includes("golang")) return "go";
  if (h.includes("ruby") || h === "rb") return "ruby";
  if (h.includes("php")) return "php";
  if (h.includes("csharp") || h === "c#" || h.includes("dotnet") || h.includes(".net"))
    return "csharp";
  if (h === "c++" || h.includes("cpp") || h.includes("c plus")) return "cpp";
  if (h === "c") return "c";
  return "unknown";
}

/**
 * Sniff the language from the raw stacktrace shape when no SDK hint is present.
 * Pure. Order matters: check the most distinctive markers first (PHP's
 * `#N path(line):` before the native `#N ... at file:line`, .NET's `in …:line`
 * before Java's `at pkg.Class.method(...)`).
 */
export function detectLanguage(raw: string): StackLanguage {
  if (!raw) return "unknown";
  if (/^\s*File ".+", line \d+, in /m.test(raw)) return "python";
  if (/:\d+:in [`']/.test(raw)) return "ruby";
  if (/^#\d+\s+.+?\(\d+\):/m.test(raw)) return "php";
  if (/\bin\s+.+?:line\s+\d+/.test(raw)) return "csharp";
  if (/^#\d+\s+(?:0x[0-9a-fA-F]+\s+)?(?:in\s+)?\S+.*\s+(?:at\s+)?.+?:\d+/m.test(raw)) return "cpp";
  if (/^\s*at\s+[\w$.]+\.[\w$<>]+\([^)]*\)\s*$/m.test(raw)) return "java";
  if (/^\t.+?:\d+(?:\s+\+0x[0-9a-f]+)?\s*$/m.test(raw) && /\)\s*$/m.test(raw)) return "go";
  if (/^\s*at\s+.+:\d+:\d+\)?\s*$/m.test(raw) || /@.+:\d+:\d+/.test(raw)) return "javascript";
  return "unknown";
}

/**
 * Parse a raw stacktrace into normalized frames, dispatching by language
 * (hinted or sniffed). Pure. Returns [] for an unparseable/empty trace — the
 * builder falls back to type+message fingerprinting in that case.
 */
export function parseStacktrace(
  raw: string,
  language: StackLanguage = "unknown",
): { language: StackLanguage; frames: ParsedFrame[] } {
  const lang = language !== "unknown" ? language : detectLanguage(raw);
  switch (lang) {
    case "python":
      return { language: lang, frames: parsePythonStack(raw) };
    case "java":
      return { language: lang, frames: parseJavaStack(raw) };
    case "go":
      return { language: lang, frames: parseGoStack(raw) };
    case "ruby":
      return { language: lang, frames: parseRubyStack(raw) };
    case "php":
      return { language: lang, frames: parsePhpStack(raw) };
    case "c":
    case "cpp":
      return { language: lang, frames: parseNativeStack(raw) };
    case "csharp":
      return { language: lang, frames: parseDotnetStack(raw) };
    case "javascript":
      return { language: lang, frames: parseJsStack(raw) };
    default: {
      // Last-resort: try JS (most permissive) so a mislabeled trace still yields frames.
      const frames = parseJsStack(raw);
      return { language: frames.length > 0 ? "javascript" : "unknown", frames };
    }
  }
}
