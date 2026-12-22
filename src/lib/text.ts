/** Lowercase text without Polish (and other) diacritics, for searching: "Łódź" → "lodz". */
export function normalizeText(text: string): string {
  return text
    .toLocaleLowerCase("pl")
    .replace(/ł/g, "l") // "ł" has no Unicode decomposition
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}
