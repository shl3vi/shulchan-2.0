import type { Pool } from "pg";
import { z } from "zod";
import { contains, PAGE_SIZE } from "./reports.js";

/** What the page may sort by, and the column each one stands for. Nothing else reaches ORDER BY. */
const SORT = {
  time: "created_at",
  name: "lower(name)",
  email: "lower(email)",
  category: "category",
} as const;

export const messagesQuery = z.object({
  search: z.string().trim().max(100).default(""),
  category: z.enum(["bug", "suggestion", "complaint"]).optional(),
  /** Messages at or after `from`, and before `to`. The page sends the edges of the admin's own days. */
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  sort: z.enum(["time", "name", "email", "category"]).default("time"),
  dir: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});

export type MessagesQuery = z.infer<typeof messagesQuery>;

export type SupportMessage = {
  id: string;
  name: string;
  email: string;
  category: string;
  message: string;
  createdAt: Date;
};

const COLUMNS = `id, name, email, category, message, created_at AS "createdAt"`;

export async function findMessages(pool: Pool, query: MessagesQuery) {
  const values: unknown[] = [];
  const where: string[] = [];
  const value = (next: unknown) => `$${values.push(next)}`;

  if (query.search) {
    const like = value(contains(query.search));
    where.push(`(${["name", "email", "message"].map((column) => `${column} ILIKE ${like}`).join(" OR ")})`);
  }
  if (query.category) where.push(`category = ${value(query.category)}`);
  if (query.from) where.push(`created_at >= ${value(query.from)}`);
  if (query.to) where.push(`created_at < ${value(query.to)}`);
  const filter = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const counted = await pool.query<{ total: number }>(`SELECT count(*)::int AS total FROM support_messages ${filter}`, values);
  const total = counted.rows[0]?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(query.page, pages);

  const direction = query.dir === "asc" ? "ASC" : "DESC";
  // Equal names or categories fall back to the newest first, and the id keeps pages from overlapping.
  const order = query.sort === "time" ? `created_at ${direction}, id` : `${SORT[query.sort]} ${direction}, created_at DESC, id`;
  const found = await pool.query<SupportMessage>(
    `SELECT ${COLUMNS}
     FROM support_messages ${filter}
     ORDER BY ${order}
     LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    values,
  );
  return { messages: found.rows, total, page, pages };
}

export async function readMessage(pool: Pool, id: string) {
  const found = await pool.query<SupportMessage>(`SELECT ${COLUMNS} FROM support_messages WHERE id = $1`, [id]);
  return found.rows[0] ? { message: found.rows[0] } : null;
}
