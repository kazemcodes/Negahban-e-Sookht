import { query } from '../db';

export interface Session {
  id: string;
  userId: string;
  refreshToken: string;
  ipAddress: string;
  userAgent: string;
  expiresAt: Date;
  createdAt: Date;
}

export const createSession = async (
  userId: string,
  refreshToken: string,
  ipAddress: string,
  userAgent: string,
  expiresAt: Date
): Promise<Session> => {
  const result = await query(
    `INSERT INTO user_sessions (user_id, refresh_token, ip_address, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, user_id, refresh_token, ip_address, user_agent, expires_at, created_at`,
    [userId, refreshToken, ipAddress, userAgent, expiresAt]
  );

  const session = result.rows[0];
  return {
    id: session.id,
    userId: session.user_id,
    refreshToken: session.refresh_token,
    ipAddress: session.ip_address,
    userAgent: session.user_agent,
    expiresAt: session.expires_at,
    createdAt: session.created_at,
  };
};

export const findSessionByRefreshToken = async (refreshToken: string): Promise<Session | null> => {
  const result = await query(
    `SELECT id, user_id, refresh_token, ip_address, user_agent, expires_at, created_at
     FROM user_sessions
     WHERE refresh_token = $1 AND expires_at > NOW()`,
    [refreshToken]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const session = result.rows[0];
  return {
    id: session.id,
    userId: session.user_id,
    refreshToken: session.refresh_token,
    ipAddress: session.ip_address,
    userAgent: session.user_agent,
    expiresAt: session.expires_at,
    createdAt: session.created_at,
  };
};

export const deleteSession = async (refreshToken: string): Promise<boolean> => {
  const result = await query(
    'DELETE FROM user_sessions WHERE refresh_token = $1',
    [refreshToken]
  );
  return result.rowCount !== null && result.rowCount > 0;
};

export const deleteAllUserSessions = async (userId: string): Promise<void> => {
  await query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);
};

export const deleteExpiredSessions = async (): Promise<void> => {
  await query('DELETE FROM user_sessions WHERE expires_at < NOW()');
};

export const getUserActiveSessions = async (userId: string): Promise<Session[]> => {
  const result = await query(
    `SELECT id, user_id, refresh_token, ip_address, user_agent, expires_at, created_at
     FROM user_sessions
     WHERE user_id = $1 AND expires_at > NOW()
     ORDER BY created_at DESC`,
    [userId]
  );

  return result.rows.map(session => ({
    id: session.id,
    userId: session.user_id,
    refreshToken: session.refresh_token,
    ipAddress: session.ip_address,
    userAgent: session.user_agent,
    expiresAt: session.expires_at,
    createdAt: session.created_at,
  }));
};
