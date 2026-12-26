import fs from "node:fs";

const read = (lang) => JSON.parse(fs.readFileSync(new URL(`../src/locales/${lang}.json`, import.meta.url), "utf8"));
const en = read("en");
const expected = Object.keys(en).sort();
for (const lang of ["en", "zh-TW", "zh-CN", "fil"]) {
  const data = read(lang);
  const keys = Object.keys(data).sort();
  if (JSON.stringify(keys) !== JSON.stringify(expected)) throw new Error(`${lang}: translation keys differ`);
  for (const [key, value] of Object.entries(data)) {
    if (typeof value !== "string" || !value.trim()) throw new Error(`${lang}: empty ${key}`);
    if (/\bsignals?\b/i.test(value)) throw new Error(`${lang}: prohibited wording in ${key}`);
    const placeholders = (s) => (s.match(/\{\w+\}/g) || []).sort().join(",");
    if (placeholders(value) !== placeholders(en[key])) throw new Error(`${lang}: placeholders differ in ${key}`);
  }
  console.log(`${lang}: ${keys.length} strings checked`);
}
