import { readFileSync } from "node:fs";

// What reading any AI tool's log of a session needs.

export const isText = (value: unknown): value is string => typeof value === "string";
export const isUnder = (path: string, folder: string) => path === folder || path.startsWith(`${folder}/`);
export const isTemp = (path: string) => /^(?:\/private)?\/(?:tmp|var\/folders)\//.test(path);

/** On one line, cut to so many characters. */
export const clip = (text: string, most: number): string => {
  const letters = [...text.replaceAll(/\s+/g, " ")];
  return letters.length > most ? `${letters.slice(0, most).join("")}…` : letters.join("");
};

/** A log's steps, a line of JSON each, one it broke off left out. */
export function stepsIn<T>(file: string): T[] {
  return readFileSync(file, "utf8")
    .split("\n")
    .flatMap((line) => {
      try {
        const step = JSON.parse(line);
        // biome-ignore lint/nursery/noUnsafeTypeAssertion: each tool's reader marks what a step can lack as optional.
        return typeof step === "object" && step !== null ? [step as T] : [];
      } catch {
        return [];
      }
    });
}
