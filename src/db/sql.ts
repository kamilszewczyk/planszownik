import { type AnyColumn, getTableName, sql } from "drizzle-orm";

/**
 * A column as "table"."column". Needed in raw subqueries: in a single-table select drizzle
 * writes bare column names, so "id" inside a subquery would bind to the subquery's own table.
 */
export function col(column: AnyColumn) {
  return sql`${sql.identifier(getTableName(column.table))}.${sql.identifier(column.name)}`;
}
