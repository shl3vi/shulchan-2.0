import type { Pool } from "pg";
import { z } from "zod";

export const PAGE_SIZE = 50;

/** What the page may sort by, and the column each one stands for. Nothing else reaches ORDER BY. */
const SORT = {
  time: "created_at",
  reported: "lower(reported_name)",
  reporter: "lower(reporter_name)",
  reason: "reason",
  table: "table_id",
} as const;

export const reportsQuery = z.object({
  search: z.string().trim().max(100).default(""),
  reason: z.enum(["name", "camera", "microphone"]).optional(),
  /** Reports at or after `from`, and before `to`. The page sends the edges of the admin's own days. */
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  sort: z.enum(["time", "reported", "reporter", "reason", "table"]).default("time"),
  dir: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});

export type ReportsQuery = z.infer<typeof reportsQuery>;

export type Report = {
  id: string;
  tableId: string;
  reporterKey: string;
  reporterName: string;
  reportedKey: string;
  reportedName: string;
  reason: string;
  note: string | null;
  createdAt: Date;
};

const COLUMNS = `id, table_id AS "tableId", reporter_key AS "reporterKey", reporter_name AS "reporterName",
  reported_key AS "reportedKey", reported_name AS "reportedName", reason, note, created_at AS "createdAt"`;

/** A person types `50%` to find "50%", not everything. */
export function contains(text: string) {
  return `%${text.replace(/[\\%_]/g, "\\$&")}%`;
}

export async function findReports(pool: Pool, query: ReportsQuery) {
  const values: unknown[] = [];
  const where: string[] = [];
  const value = (next: unknown) => `$${values.push(next)}`;

  if (query.search) {
    const like = value(contains(query.search));
    const columns = ["reported_name", "reporter_name", "table_id", "reported_key", "reporter_key", "note"];
    where.push(`(${columns.map((column) => `${column} ILIKE ${like}`).join(" OR ")})`);
  }
  if (query.reason) where.push(`reason = ${value(query.reason)}`);
  if (query.from) where.push(`created_at >= ${value(query.from)}`);
  if (query.to) where.push(`created_at < ${value(query.to)}`);
  const filter = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const counted = await pool.query<{ total: number }>(`SELECT count(*)::int AS total FROM reports ${filter}`, values);
  const total = counted.rows[0]?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(query.page, pages);

  const direction = query.dir === "asc" ? "ASC" : "DESC";
  // Equal names or reasons fall back to the newest first, and the id keeps pages from overlapping.
  const order = query.sort === "time" ? `created_at ${direction}, id` : `${SORT[query.sort]} ${direction}, created_at DESC, id`;
  const found = await pool.query<Report>(
    `SELECT ${COLUMNS}
     FROM reports ${filter}
     ORDER BY ${order}
     LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    values,
  );
  return { reports: found.rows, total, page, pages };
}

/** One report, with what is known about both players from every other report. A player is a device, whatever name it used. */
export async function readReport(pool: Pool, id: string) {
  const found = await pool.query<Report>(`SELECT ${COLUMNS} FROM reports WHERE id = $1`, [id]);
  const report = found.rows[0];
  if (!report) return null;
  const [others, reported, reporter] = await Promise.all([
    pool.query<Report>(
      `SELECT ${COLUMNS} FROM reports WHERE reported_key = $1 AND id <> $2 ORDER BY created_at DESC, id LIMIT ${PAGE_SIZE}`,
      [report.reportedKey, id],
    ),
    pool.query<{ reports: number; reporters: number; names: string[] }>(
      `SELECT count(*)::int AS reports, count(DISTINCT reporter_key)::int AS reporters, array_agg(DISTINCT reported_name) AS names
       FROM reports WHERE reported_key = $1`,
      [report.reportedKey],
    ),
    pool.query<{ reports: number; players: number; names: string[] }>(
      `SELECT count(*)::int AS reports, count(DISTINCT reported_key)::int AS players, array_agg(DISTINCT reporter_name) AS names
       FROM reports WHERE reporter_key = $1`,
      [report.reporterKey],
    ),
  ]);
  return { report, others: others.rows, reported: reported.rows[0]!, reporter: reporter.rows[0]! };
}
