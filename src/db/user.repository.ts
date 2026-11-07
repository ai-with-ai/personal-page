import mysql, { Pool, RowDataPacket } from 'mysql2/promise';

/** Row mapping of the `user` table in the `personal` MySQL database. */
export interface UserRow extends RowDataPacket {
  ID: number;
  CREATED: Date;
  MODIFIED: Date | null;
  NICK: string;
  EMAIL: string;
  NAME: string | null;
  SURNAME: string | null;
  /** SHA-256 of the password, hex encoded (64 chars). */
  PASSWORD: string;
  PROFILE: string;
  STATUS: 'ACTIVE' | 'INACTIVE' | 'PENDING';
  ACTIVATION_CODE: string | null;
  ACTIVATION_CODE_EXPIRY: Date | null;
  PASSWORD_RESET_TOKEN: string | null;
  RESET_TOKEN_EXPIRY: Date | null;
}

let pool: Pool | undefined;

/** The DB is used only when DB_HOST is set; otherwise callers fall back to env credentials. */
export function isDbConfigured(): boolean {
  return !!process.env['DB_HOST'];
}

function getPool(): Pool {
  pool ??= mysql.createPool({
    host: process.env['DB_HOST'],
    port: Number(process.env['DB_PORT'] ?? 3306),
    user: process.env['DB_USER'],
    password: process.env['DB_PASSWORD'],
    database: process.env['DB_NAME'] ?? 'personal',
    waitForConnections: true,
    connectionLimit: 5,
    connectTimeout: 5000,
    ssl: process.env['DB_SSL'] === 'true' ? { rejectUnauthorized: true } : undefined,
  });
  return pool;
}

export async function findActiveUserByNick(nick: string): Promise<UserRow | undefined> {
  const [rows] = await getPool().execute<UserRow[]>(
    "SELECT * FROM `user` WHERE `NICK` = ? AND `STATUS` = 'ACTIVE' LIMIT 1",
    [nick],
  );
  return rows[0];
}
