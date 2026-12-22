import { join } from "node:path";

/** The plugin's folder. */
export const PLUGIN = join(import.meta.dirname, "../..");

/** The path wbc was called by, and from where. */
export type Caller = { wbc: string; cwd: string };

/** Something wbc won't do, with why: exit 1. */
export class Refused extends Error {}
