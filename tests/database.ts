import type { PGlite } from "@electric-sql/pglite";
import { generateDrizzleJson, generateMigration } from "drizzle-kit/api";
import * as schema from "../configs/schema";

/** Creates the tables in an in-process Postgres, straight from the Drizzle schema. */
export async function createTables(client: PGlite) {
  const statements = await generateMigration(generateDrizzleJson({}), generateDrizzleJson(schema));
  await client.exec(statements.join("\n"));
}
