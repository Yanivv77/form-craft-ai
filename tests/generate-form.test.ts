import { createServer, type Server } from "node:http";
import { afterEach, expect, it, vi } from "vitest";
import { generateForm } from "@/lib/generate-form";

vi.mock("server-only", () => ({}));

const DRAFT = { formTitle: "Trip", formHeading: "", fields: [{ fieldName: "name", fieldType: "text", label: "Name" }] };
const ANSWER = JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(DRAFT) }] } }] });
let server: Server;

/** Starts a Gemini that answers each call with the next status. */
async function startGemini(...statuses: number[]) {
  const paths: string[] = [];
  server = createServer((request, response) => {
    paths.push(request.url!);
    response.writeHead(statuses[paths.length - 1], { "Content-Type": "application/json" }).end(ANSWER);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  vi.stubEnv("GOOGLE_GEMINI_BASE_URL", `http://127.0.0.1:${(server.address() as { port: number }).port}`);
  vi.stubEnv("GEMINI_API_KEY", "fake");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  return paths;
}

afterEach(() => {
  server.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("tries once more when Gemini is busy", async () => {
  const paths = await startGemini(503, 200);
  expect((await generateForm("a trip")).formTitle).toBe("Trip");
  expect(paths).toHaveLength(2);
});

it("gives up after the second failure", async () => {
  const paths = await startGemini(503, 503);
  await expect(generateForm("a trip")).rejects.toThrow();
  expect(paths).toHaveLength(2);
});

it("uses the model from GEMINI_MODEL", async () => {
  const paths = await startGemini(200);
  vi.stubEnv("GEMINI_MODEL", "gemini-test");
  await generateForm("a trip");
  expect(paths[0]).toContain("models/gemini-test:");
});
