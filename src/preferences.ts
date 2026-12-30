import { assets, languages } from "./assets";

export const modes = {
  refine: "Live + refinement",
  live: "Live",
  final: "After recording",
};
export type Mode = keyof typeof modes;
export const expiry = [0, 1, 5, 15];
export type Preferences = {
  installed: string[];
  language: string;
  mode: Mode;
  unload: number;
  glossary: string;
};

export function normalize(p?: Partial<Preferences>): Preferences {
  const installed = Array.isArray(p?.installed)
    ? [...new Set(p.installed.filter((l) => typeof l === "string" && Object.hasOwn(languages, l)))]
    : [];
  return {
    installed,
    language: p?.language && installed.includes(p.language) ? p.language : "auto",
    mode: p?.mode && Object.hasOwn(modes, p.mode) ? p.mode : "refine",
    unload: p?.unload && expiry.includes(p.unload) ? p.unload : 0,
    glossary: typeof p?.glossary === "string" ? p.glossary.slice(0, 2048) : "",
  };
}
export function files(codes: string[]) {
  return new Set(
    codes.length ? ["tinyasr", "silero_vad", "tinylid", ...codes.map((c) => languages[c].pack)] : [],
  );
}
export function difference(a: string[], b: string[]) {
  const keep = files(b);
  return [...files(a)].filter((id) => !keep.has(id));
}
export function size(ids: Iterable<string>) {
  let bytes = 0;
  for (const id of ids) bytes += assets[id].size;
  return bytes ? (bytes / 1e6).toFixed(1) + " MB" : "Cached";
}
