import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./export";

describe("csvCell", () => {
  it("leaves plain values alone", () => {
    expect(csvCell("Azul")).toBe("Azul");
    expect(csvCell(42)).toBe("42");
    expect(csvCell(null)).toBe("");
  });
  it("quotes separators, quotes and new lines", () => {
    expect(csvCell("Brass: Birmingham, wersja PL")).toBe('"Brass: Birmingham, wersja PL"');
    expect(csvCell('Gra "na szybko"')).toBe('"Gra ""na szybko"""');
    expect(csvCell("linia 1\nlinia 2")).toBe('"linia 1\nlinia 2"');
  });
  it("writes booleans in Polish", () => {
    expect(csvCell(true)).toBe("tak");
    expect(csvCell(false)).toBe("nie");
  });
});

describe("toCsv", () => {
  it("starts with a BOM and uses CRLF", () => {
    expect(toCsv(["a", "b"], [[1, "x,y"]])).toBe('\uFEFFa,b\r\n1,"x,y"\r\n');
  });
});
