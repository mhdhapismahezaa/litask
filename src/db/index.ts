import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.ts";

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const connectionString = process.env["DATABASE_URL"];
    const isLocal =
      !connectionString ||
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1");

    global._postgresPool = new Pool(
      connectionString
        ? {
            connectionString,
            ssl: isLocal ? false : { rejectUnauthorized: false },
            max: 10,
            connectionTimeoutMillis: 15000,
          }
        : {
            max: 1,
            connectionTimeoutMillis: 5000,
          },
    );

    global._postgresPool.on("error", (err) => {
      console.error("Unexpected error on idle PostgreSQL pool client:", err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
