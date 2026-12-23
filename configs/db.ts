import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/** Cloudflare Workers cannot use a connection from another request, so each connection closes after one use. */
export const createDb = () => drizzle(new Pool({ connectionString: process.env.DATABASE_URL, maxUses: 1 }), { schema });
