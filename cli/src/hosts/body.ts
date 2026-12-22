/** A ticket's body with a line of its own at the end, beside any `wbc` added before. */
export function withLine(body: string, line: string): string {
  const text = body.trimEnd();
  const isBeside = /(?:^|\n)(?:Parent|Blocks|Blocked by|Related): \S+$/.test(text);
  return `${text}${text && (isBeside ? "\n" : "\n\n")}${line}`;
}
