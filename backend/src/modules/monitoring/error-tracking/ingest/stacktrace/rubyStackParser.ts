import { ParsedFrame } from "../types";

/**
 * Parse a Ruby (MRI / Rails) backtrace into frames (spec §5.3). Pure. Ruby
 * backtrace entries look like:
 *   /app/services/order.rb:42:in `submit'
 *   /app/controllers/orders_controller.rb:18:in `create'
 * Ruby lists the throwing frame first. `in_app` is false for gem paths
 * (`/gems/`, `/ruby/`, bundler vendor dirs).
 */
const RB_FRAME = /^\s*(.+?):(\d+):in\s+[`'](.+?)'\s*$/;

function isVendor(filename: string): boolean {
  return (
    filename.includes("/gems/") ||
    filename.includes("/ruby/") ||
    filename.includes("/vendor/bundle/") ||
    filename.includes("/rubygems/")
  );
}

export function parseRubyStack(raw: string): ParsedFrame[] {
  if (!raw) return [];
  const frames: ParsedFrame[] = [];

  for (const line of raw.split("\n")) {
    const m = RB_FRAME.exec(line);
    if (!m) continue;
    const filename = m[1];
    frames.push({
      module: "",
      function: m[3].trim(),
      filename,
      lineno: Number(m[2]),
      colno: 0,
      in_app: !isVendor(filename),
    });
  }

  // Ruby lists the throwing frame first; keep source order.
  return frames;
}
