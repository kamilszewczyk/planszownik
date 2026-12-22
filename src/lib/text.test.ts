import { describe, expect, it } from "vitest";
import { normalizeText } from "./text";

describe("normalizeText", () => {
  it("drops case and Polish diacritics", () => {
    expect(normalizeText("Na SKRZYDŁACH")).toBe("na skrzydlach");
    expect(normalizeText("Łódź, żółć, Gęś")).toBe("lodz, zolc, ges");
  });
  it("collapses whitespace", () => {
    expect(normalizeText("  7   Cudów  Świata ")).toBe("7 cudow swiata");
  });
});
