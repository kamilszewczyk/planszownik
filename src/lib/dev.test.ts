import { describe, expect, it } from "vitest";
import { isDevMode } from "./dev";

describe("isDevMode", () => {
  it("is on only with DEV_LOGIN=1 outside production and Vercel", () => {
    expect(isDevMode({ DEV_LOGIN: "1", NODE_ENV: "development" })).toBe(true);
    expect(isDevMode({ DEV_LOGIN: "1", NODE_ENV: "test" })).toBe(true);
  });
  it("is off in production builds", () => {
    expect(isDevMode({ DEV_LOGIN: "1", NODE_ENV: "production" })).toBe(false);
  });
  it("is off on Vercel", () => {
    expect(isDevMode({ DEV_LOGIN: "1", NODE_ENV: "development", VERCEL: "1" })).toBe(false);
  });
  it("is off without the flag", () => {
    expect(isDevMode({ NODE_ENV: "development" })).toBe(false);
    expect(isDevMode({ DEV_LOGIN: "true", NODE_ENV: "development" })).toBe(false);
  });
});
