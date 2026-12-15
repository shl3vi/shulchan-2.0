import pg from "pg";

/**
 * The game's own database, opened so that Postgres itself refuses any write.
 * The table service owns the tables and creates them; this service only looks.
 */
export function openDatabase(connectionString: string) {
  const pool = new pg.Pool({
    connectionString,
    max: 3,
    options: "-c default_transaction_read_only=on",
    statement_timeout: 5000,
    query_timeout: 6000,
    connectionTimeoutMillis: 5000,
  });
  // A connection that drops while idle is replaced on the next query; without a listener it would end the process.
  pool.on("error", (error) => console.error("postgres:", error.message));
  return pool;
}
