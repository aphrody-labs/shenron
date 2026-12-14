import { readFileSync } from "node:fs";

const data = JSON.parse(
  readFileSync(
    "C:/Users/omara/.gemini/antigravity-cli/brain/fad02db7-c4e1-4ceb-a065-446a879f1632/.system_generated/steps/359/output.txt",
    "utf8",
  ),
);

for (const item of data.items ?? []) {
  const nonEmpty = (item.pages ?? []).filter((p: { text?: string }) => Boolean(p.text)).length;
  if (nonEmpty > 0 && /daizen|chō|chozen|exciting|landmark|forever|histoire|encyclop/i.test(item.title ?? "")) {
    console.log(`[${item.id}] ${item.title} (${nonEmpty}/${(item.pages ?? []).length} pages OCR)`);
  }
}
