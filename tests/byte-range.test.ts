import { expect, it } from "vitest";
import { sliceRange } from "@/lib/byte-range";

const video = () => new Response("0123456789", { headers: { "Content-Type": "video/mp4" } });

it.each([
  ["bytes=0-1", "01", "bytes 0-1/10"],
  ["bytes=4-", "456789", "bytes 4-9/10"],
  ["bytes=8-99", "89", "bytes 8-9/10"],
  ["bytes=-3", "789", "bytes 7-9/10"],
])("answers %s with that part of the file", async (range, body, contentRange) => {
  const part = await sliceRange(video(), range);
  expect(part.status).toBe(206);
  expect(part.headers.get("Content-Range")).toBe(contentRange);
  expect(part.headers.get("Content-Type")).toBe("video/mp4");
  expect(await part.text()).toBe(body);
});

it("refuses a range past the end", async () => {
  const part = await sliceRange(video(), "bytes=10-");
  expect(part.status).toBe(416);
  expect(part.headers.get("Content-Range")).toBe("bytes */10");
});

it.each([null, "bytes=-", "bytes=0-1,4-5"])("sends the whole file for %s", async (range) => {
  const whole = await sliceRange(video(), range);
  expect(whole.status).toBe(200);
  expect(await whole.text()).toBe("0123456789");
});
