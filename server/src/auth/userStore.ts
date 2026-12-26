import { query } from "../db/pool.js";
import {
  DuplicateEmailError,
  type UserRecord,
  type UserRole,
  type UserStore,
} from "./types.js";

interface DbUserRow {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  role: UserRole;
  created_at: Date | string;
}

function mapRow(row: DbUserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    name: row.name,
    role: row.role,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

export class PostgresUserStore implements UserStore {
  async findByEmail(email: string): Promise<UserRecord | null> {
    const res = await query<DbUserRow>(
      `SELECT id, email, password_hash, name, role, created_at
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [email.trim().toLowerCase()]
    );
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    const res = await query<DbUserRow>(
      `SELECT id, email, password_hash, name, role, created_at
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  }

  async create(input: {
    email: string;
    passwordHash: string;
    name: string;
    role: UserRole;
  }): Promise<UserRecord> {
    try {
      const res = await query<DbUserRow>(
        `INSERT INTO users (email, password_hash, name, role)
         VALUES ($1, $2, $3, $4)
         RETURNING id, email, password_hash, name, role, created_at`,
        [input.email.trim().toLowerCase(), input.passwordHash, input.name.trim(), input.role]
      );
      return mapRow(res.rows[0]);
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === "23505") {
        throw new DuplicateEmailError();
      }
      throw err;
    }
  }
}
