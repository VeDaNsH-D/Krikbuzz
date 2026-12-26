import type { UserRole } from "../auth/types.js";
import { query } from "../db/pool.js";

export interface ChatMessageRecord {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  text: string;
  createdAt: string;
}

export interface ChatStore {
  create(input: {
    matchId: string;
    userId: string;
    userName: string;
    userRole: UserRole;
    text: string;
  }): Promise<ChatMessageRecord>;
  listRecent(matchId: string, limit?: number): Promise<ChatMessageRecord[]>;
}

interface DbChatRow {
  id: string;
  match_id: string;
  user_id: string;
  user_name: string;
  user_role: UserRole;
  text: string;
  created_at: Date | string;
}

function mapRow(row: DbChatRow): ChatMessageRecord {
  return {
    id: row.id,
    matchId: row.match_id,
    userId: row.user_id,
    userName: row.user_name,
    userRole: row.user_role,
    text: row.text,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

export class PostgresChatStore implements ChatStore {
  async create(input: {
    matchId: string;
    userId: string;
    userName: string;
    userRole: UserRole;
    text: string;
  }): Promise<ChatMessageRecord> {
    const res = await query<DbChatRow>(
      `INSERT INTO chat_messages (match_id, user_id, user_name, user_role, text)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [input.matchId, input.userId, input.userName, input.userRole, input.text]
    );
    return mapRow(res.rows[0]);
  }

  async listRecent(matchId: string, limit = 60): Promise<ChatMessageRecord[]> {
    const safeLimit = Math.min(200, Math.max(1, limit));
    const res = await query<DbChatRow>(
      `SELECT * FROM (
         SELECT * FROM chat_messages
         WHERE match_id = $1
         ORDER BY created_at DESC
         LIMIT $2
       ) sub
       ORDER BY created_at ASC`,
      [matchId, safeLimit]
    );
    return res.rows.map(mapRow);
  }
}
