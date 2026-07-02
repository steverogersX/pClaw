export const MAX_LINES = 2000;
export const MAX_BYTES = 50 * 1024;

export function truncate(
  output: string,
  opts: { maxLines?: number; maxBytes?: number; direction?: "head" | "tail" } = {},
): string {
  const maxLines = opts.maxLines ?? MAX_LINES;
  const maxBytes = opts.maxBytes ?? MAX_BYTES;
  const direction = opts.direction ?? "head";

  const lines = output.split("\n");
  let text = output;
  let truncated = false;

  if (lines.length > maxLines) {
    const kept = direction === "head" ? lines.slice(0, maxLines) : lines.slice(-maxLines);
    text = kept.join("\n");
    truncated = true;
  }

  if (text.length > maxBytes) {
    text = direction === "head" ? text.slice(0, maxBytes) : text.slice(-maxBytes);
    truncated = true;
  }

  if (!truncated) return output;

  const removed = lines.length > maxLines ? lines.length - maxLines : 0;
  const notice = `\n\n…[output truncated${
    removed ? `, ${removed} more lines omitted` : ""
  } — narrow your query (add a keyword, app, or time range) or request a specific frame with get_frame]`;
  return text + notice;
}
