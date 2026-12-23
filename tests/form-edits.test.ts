import { describe, expect, it } from "vitest";
import { toFormDefinition } from "@/lib/form-definition";
import { addField, blankField, moveField, putField, renameSection } from "@/lib/form-edits";

/** "a:X b:X" is two fields in section X. A bare "a" has no section. */
const read = (text: string) =>
  toFormDefinition({
    fields: text.split(" ").map((part) => {
      const [fieldName, section = ""] = part.split(":");
      return { fieldName, section };
    }),
  }).fields;
const write = (fields: ReturnType<typeof read>) =>
  fields.map(({ fieldName, section }) => (section ? `${fieldName}:${section}` : fieldName)).join(" ");
const field = (text: string) => read(text)[0];

describe("putField", () => {
  it.each([
    ["changes a field where it stands", "a:X b:X c:Y", "a:X", "a:X b:X c:Y"],
    ["adds a field to the end of its section", "a:X b:Y", "n:X", "a:X n:X b:Y"],
    ["adds a field with a new section at the end", "a:X b:Y", "n:Z", "a:X b:Y n:Z"],
    ["moves a field to the end of the section it is given", "a:X b:X c:Y", "a:Y", "b:X c:Y a:Y"],
    ["starts a new section below the old one, not inside it", "a:X b:X c:Y", "a:Z", "b:X a:Z c:Y"],
    ["keeps the place of a section with one field when that field starts a new one", "a:X b:Y c:Z", "b:N", "a:X b:N c:Z"],
    ["adds a field to a form without sections", "a b", "n", "a b n"],
  ])("%s", (_name, before, change, after) => {
    expect(write(putField(read(before), field(change)))).toBe(after);
  });

  it("adds the first field of an empty form", () => {
    expect(write(putField([], field("a")))).toBe("a");
  });

  it("stores the changed text", () => {
    expect(putField(read("a b"), { ...field("a"), label: "New" }).map((f) => f.label)).toEqual(["New", "b"]);
  });
});

describe("addField", () => {
  const twice = read("a:X b:Y c:X");

  it("adds to the section it was asked for, also when another one has the same title", () => {
    expect(write(addField(twice, field("n:X"), twice[0]))).toBe("a:X n:X b:Y c:X");
    expect(write(addField(twice, field("n:X"), twice[2]))).toBe("a:X b:Y c:X n:X");
  });

  it("follows a section that was changed before adding", () => {
    expect(write(addField(twice, field("n:Y"), twice[0]))).toBe("a:X b:Y n:Y c:X");
  });
});

describe("moveField", () => {
  it.each([
    ["b", -1, "a:X b:X c:Y", "b:X a:X c:Y"],
    ["a", 1, "a:X b:X c:Y", "b:X a:X c:Y"],
    ["c", -1, "a:X b:X c:Y", "a:X b:X c:X"],
    ["b", 1, "a:X b:X c:Y", "a:X b:Y c:Y"],
    ["a", -1, "a:X b:X", "a:X b:X"],
    ["b", 1, "a:X b:X", "a:X b:X"],
  ] as const)("moves %s by %i in %s", (name, step, before, after) => {
    expect(write(moveField(read(before), name, step))).toBe(after);
  });
});

it("renames one section and leaves the others alone", () => {
  expect(write(renameSection(read("a:X b:X c:Y"), "a", " Z "))).toBe("a:Z b:Z c:Y");
});

it("gives every new field its own name", () => {
  expect(blankField("X").fieldName).not.toBe(blankField("X").fieldName);
});
