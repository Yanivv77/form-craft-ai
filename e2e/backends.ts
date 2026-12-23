import { createServer } from "node:http";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { createTables } from "../tests/database";
import { DB_PORT, GEMINI_PORT, generatedForm, revisedForm } from "./fixtures";

const client = new PGlite();
await createTables(client);
await new PGLiteSocketServer({ db: client, port: DB_PORT, host: "127.0.0.1", maxConnections: 10 }).start();

createServer(async (request, response) => {
  // Only a request to change a form carries the form's definition.
  const body = Buffer.concat(await request.toArray()).toString();
  const form = body.includes("Form definition:") ? revisedForm : generatedForm;
  response.setHeader("Content-Type", "application/json");
  response.end(
    JSON.stringify({
      candidates: [
        { content: { role: "model", parts: [{ text: JSON.stringify(form) }] }, finishReason: "STOP" },
      ],
    }),
  );
}).listen(GEMINI_PORT, "127.0.0.1");

console.log("e2e backends ready");
