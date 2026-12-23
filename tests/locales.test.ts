import { expect, it } from "vitest";
import en from "@/locales/en/translation.json";
import he from "@/locales/he/translation.json";

const keys = (node: object, prefix = ""): string[] =>
  Object.entries(node).flatMap(([key, value]) =>
    typeof value === "object" ? keys(value, `${prefix}${key}.`) : [prefix + key],
  );

it("translates every text into both languages", () => {
  expect(keys(he).sort()).toEqual(keys(en).sort());
});
