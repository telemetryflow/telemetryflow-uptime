import { ParsedFrame } from "../types";

/**
 * Parse a .NET / C# stacktrace into frames (spec §5.3). Pure. CLR frames look
 * like:
 *   at MyApp.Services.OrderService.Submit(Int32 id) in C:\src\MyApp\OrderService.cs:line 88
 *   at MyApp.Program.Main(String[] args) in /src/Program.cs:line 12
 *   at System.Threading.Tasks.Task.Execute()                    (no file info)
 * C# and .NET share this shape (StackLanguage "csharp"). The fully-qualified
 * `Namespace.Class.Method` is split into module (namespace + class) and
 * function (method). `in_app` is false for System.* / Microsoft.* / framework
 * namespaces. The CLR lists the throwing frame first.
 */
const DOTNET_WITH_FILE = /^\s*at\s+(.+?)\s+in\s+(.+?):line\s+(\d+)\s*$/;
const DOTNET_NO_FILE = /^\s*at\s+(.+?)\s*$/;

const VENDOR_PREFIXES = [
  "System.",
  "Microsoft.",
  "Newtonsoft.",
  "Serilog.",
  "Castle.",
  "Autofac.",
  "MediatR.",
];

function isVendor(fq: string): boolean {
  return VENDOR_PREFIXES.some((p) => fq.startsWith(p));
}

function splitMember(signature: string): { module: string; func: string; fq: string } {
  const fq = signature.replace(/\(.*\)$/, ""); // Namespace.Class.Method (drop args)
  const dot = fq.lastIndexOf(".");
  if (dot === -1) return { module: "", func: signature, fq };
  return { module: fq.slice(0, dot), func: fq.slice(dot + 1), fq };
}

export function parseDotnetStack(raw: string): ParsedFrame[] {
  if (!raw) return [];
  const frames: ParsedFrame[] = [];

  for (const line of raw.split("\n")) {
    let m = DOTNET_WITH_FILE.exec(line);
    if (m) {
      const { module, func, fq } = splitMember(m[1]);
      frames.push({
        module,
        function: func,
        filename: m[2],
        lineno: Number(m[3]),
        colno: 0,
        in_app: !isVendor(fq),
      });
      continue;
    }

    m = DOTNET_NO_FILE.exec(line);
    if (m && /^at\s/.test(line.trim())) {
      const { module, func, fq } = splitMember(m[1]);
      frames.push({
        module,
        function: func,
        filename: "",
        lineno: 0,
        colno: 0,
        in_app: !isVendor(fq),
      });
    }
  }

  // CLR lists the throwing frame first; keep source order.
  return frames;
}
