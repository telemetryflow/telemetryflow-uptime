// Chat export helpers — download a single reply or a whole tab's conversation
// as Markdown (.md) or Microsoft Word (.doc). Shared by ChatMessage (per-reply)
// and ChatSurface (per-tab / whole conversation).
import { marked } from "marked";
import DOMPurify from "dompurify";

function stamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
    `-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  );
}

function triggerDownload(content: string, mime: string, filename: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Download raw markdown as a `.md` file. */
export function downloadMarkdown(md: string, baseName: string): void {
  triggerDownload(md, "text/markdown;charset=utf-8", `${baseName}-${stamp()}.md`);
}

/** Render markdown → sanitized Word-compatible HTML and download as `.doc`. */
export function downloadWordDoc(
  md: string,
  baseName: string,
  title = "TelemetryFlow AI Conversation",
): void {
  const safe = DOMPurify.sanitize(marked(md) as string);
  const wordHtml =
    `<html xmlns:o="urn:schemas-microsoft-com:office:office" ` +
    `xmlns:w="urn:schemas-microsoft-com:office:word" ` +
    `xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8">` +
    `<title>${title}</title>` +
    `<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]-->` +
    `<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.5;margin:2cm}` +
    `table{border-collapse:collapse;width:100%;margin:10px 0}` +
    `th,td{border:1px solid #999;padding:6px 10px;text-align:left}th{background:#f0f0f0}` +
    `h1,h2,h3,h4{color:#1a1a1a}code{font-family:Consolas,monospace;background:#f5f5f5;padding:1px 4px}` +
    `pre{background:#f5f5f5;padding:10px;border:1px solid #ddd;white-space:pre-wrap}` +
    `blockquote{border-left:3px solid #ccc;margin:0;padding-left:12px;color:#555}` +
    `hr{border:none;border-top:1px solid #ccc}</style></head><body>${safe}</body></html>`;
  triggerDownload(wordHtml, "application/msword;charset=utf-8", `${baseName}-${stamp()}.doc`);
}

/** Convert markdown → a valid RTF document and download as `.rtf`. Headings
 *  become bold/larger; paragraphs are preserved. Opens in Word/Pages/TextEdit. */
export function downloadRtf(md: string, baseName: string): void {
  const esc = (s: string): string => s.replace(/[\\{}]/g, (c) => `\\${c}`);
  const body = md
    .split(/\r?\n/)
    .map((line) => {
      const h = line.match(/^(#{1,6})\s+(.+)$/);
      if (h) return `{\\b\\fs${Math.max(22, 34 - h[1].length * 2)} ${esc(h[2])}}\\par`;
      return `${esc(line)}\\par`;
    })
    .join("\n");
  const rtf =
    `{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0 Calibri;}}\\f0\\fs22 ${body}}`;
  triggerDownload(rtf, "application/rtf;charset=utf-8", `${baseName}-${stamp()}.rtf`);
}

/** Download any serializable value as a pretty-printed `.json` file. */
export function downloadJson(data: unknown, baseName: string): void {
  triggerDownload(
    JSON.stringify(data, null, 2),
    "application/json;charset=utf-8",
    `${baseName}-${stamp()}.json`,
  );
}

/**
 * "Save as PDF" — dependency-free: render the markdown to sanitized HTML, open a
 * print window and trigger the browser print dialog (the user picks "Save as PDF").
 * Falls back to a Word doc download if the print window is blocked by the browser.
 */
export function downloadPdf(md: string, baseName: string, title = "Export"): void {
  const html = DOMPurify.sanitize(marked(md) as string);
  const win = window.open("", "_blank");
  if (!win) {
    downloadWordDoc(md, baseName, title);
    return;
  }
  win.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>` +
      `<style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;` +
      `max-width:820px;margin:32px auto;padding:0 24px;line-height:1.6;color:#1a1a1a}` +
      `pre{background:#f5f5f5;padding:12px;border-radius:6px;overflow:auto}` +
      `code{font-family:ui-monospace,Menlo,monospace}` +
      `h1,h2,h3{line-height:1.25}</style></head><body>${html}</body></html>`,
  );
  win.document.close();
  win.focus();
  // Give the content a tick to lay out before invoking print.
  setTimeout(() => win.print(), 300);
}

/** Flatten a tab's messages into one markdown doc with role headers. */
export function conversationToMarkdown(
  messages: ReadonlyArray<{ role: string; content: string }>,
  title = "AI Conversation",
): string {
  const out: string[] = [`# ${title}`, ""];
  for (const m of messages) {
    const who =
      m.role === "user"
        ? "You"
        : m.role === "assistant"
          ? "TFO-Assistant"
          : m.role;
    out.push(`## ${who}`, "", m.content, "", "---", "");
  }
  return out.join("\n");
}
