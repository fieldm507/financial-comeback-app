// Turns the legal markdown files into TypeScript strings the pages can import.
// Run after editing src/content/legal/*.md:  node scripts/sync-legal.mjs
import { readFileSync, writeFileSync } from "node:fs";

const files = [
  ["privacy-policy.md", "privacy-policy.ts", "privacyPolicy"],
  ["terms-of-service.md", "terms-of-service.ts", "termsOfService"],
];
for (const [md, ts, name] of files) {
  const text = readFileSync(new URL(`../src/content/legal/${md}`, import.meta.url), "utf8");
  writeFileSync(
    new URL(`../src/content/legal/${ts}`, import.meta.url),
    `// Generated from ${md} by scripts/sync-legal.mjs. Edit the markdown, not this file.\nexport const ${name} = ${JSON.stringify(text)};\n`,
  );
}
