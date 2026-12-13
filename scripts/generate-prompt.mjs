// Compiles prompts/bot-the-builder.md into a server-only TypeScript module so the
// ARCHITECT runtime prompt is bundled with the server functions (never public/ or
// the client bundle). Runs automatically before dev, build and test.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "prompts", "bot-the-builder.md");
const out = join(root, "lib", "server", "generated", "architect-prompt.ts");
const text = readFileSync(src, "utf8").replace(/\r\n/g, "\n");
if (!text.includes("BOT the Builder") || text.length < 2000) {
  throw new Error("prompts/bot-the-builder.md looks incomplete; refusing to build.");
}
const sha = createHash("sha256").update(text).digest("hex");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(
  out,
  `// AUTO-GENERATED from prompts/bot-the-builder.md by scripts/generate-prompt.mjs. Do not edit.\n` +
    `import "server-only";\n\n` +
    `export const ARCHITECT_PROMPT: string = ${JSON.stringify(text)};\n` +
    `export const ARCHITECT_PROMPT_SHA256 = ${JSON.stringify(sha)};\n`,
);
console.log(`[prompt] compiled ${text.length} chars, sha256 ${sha.slice(0, 12)}`);
