import { sql } from "drizzle-orm";
import { statements } from "../schema";

/** The SQL form of core's `accountIdOf` (a repository test checks they agree). */
export const accountIdSql = sql<string>`${statements.bankId} || ':' || coalesce(${statements.accountRef}, '')`;
