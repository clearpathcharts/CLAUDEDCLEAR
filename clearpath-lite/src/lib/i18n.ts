import en from "@/locales/en.json";
import zhTW from "@/locales/zh-TW.json";
import zhCN from "@/locales/zh-CN.json";
import fil from "@/locales/fil.json";

export const dictionaries = { en, "zh-TW": zhTW, "zh-CN": zhCN, fil };
export type Language = keyof typeof dictionaries;
export type TextKey = keyof typeof en;
export type Translate = (key: TextKey, values?: Record<string, string | number>) => string;

export const languages: { id: Language; label: TextKey }[] = [
  { id: "en", label: "lang.en" },
  { id: "zh-TW", label: "lang.zh-TW" },
  { id: "zh-CN", label: "lang.zh-CN" },
  { id: "fil", label: "lang.fil" },
];

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(dictionaries, value);
}

export function translator(lang: Language): Translate {
  return (key, values = {}) => {
    let text: string = dictionaries[lang][key] ?? dictionaries.en[key];
    for (const [name, value] of Object.entries(values)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
    return text;
  };
}

export function readStorage(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
export function writeStorage(key: string, value: string): boolean {
  try { window.localStorage.setItem(key, value); return true; } catch { return false; }
}
