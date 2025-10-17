import { User, UserRole } from '@fuelshield/shared';
import { query } from '../db';
import { hashPassword } from '../utils/password';

export interface CreateUserInput {
  username: string;
  email: string;
  password: string;
  phone?: string;
  role: UserRole;
  stationIds: string[];
}

export interface UpdateUserInput {
  email?: string;
  phone?: string;
  role?: UserRole;
  stationIds?: string[];
  twoFactorEnabled?: boolean;
  twoFactorSecret?: string;
  preferences?: User['preferences'];
}

export interface UserWithPassword extends Omit<User, 'stationIds'> {
  passwordHash: string;
  twoFactorSecret?: string;
}

export const createUser = async (input: CreateUserInput): Promise<User> => {
  const passwordHash = await hashPassword(input.password);

  const result = await query(
    `INSERT INTO users (username, email, password_hash, phone, role, two_factor_enabled)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, username, email, phone, role, two_factor_enabled, preferences, created_at, last_login_at`,
    [input.username, input.email, passwordHash, input.phone, input.role, false]
  );

  const user = result.rows[0];

  // Add station associations
  if (input.stationIds.length > 0) {
    const values = input.stationIds.map((_stationId, idx) => 
      `($1, $${idx + 2})`
    ).join(', ');
    
    await query(
      `INSERT INTO user_stations (user_id, station_id) VALUES ${values}`,
      [user.id, ...input.stationIds]
    );
  }

  return {
    ...user,
    stationIds: input.stationIds,
    twoFactorEnabled: user.two_factor_enabled,
    createdAt: user.created_at,
    lastLoginAt: user.last_login_at,
  };
};

export const findUserById = async (id: string): Promise<User | null> => {
  const result = await query(
    `SELECT u.id, u.username, u.email, u.phone, u.role, u.two_factor_enabled, 
            u.preferences, u.created_at, u.last_login_at,
            COALESCE(array_agg(us.station_id) FILTER (WHERE us.station_id IS NOT NULL), '{}') as station_ids
     FROM users u
     LEFT JOIN user_stations us ON u.id = us.user_id
     WHERE u.id = $1
     GROUP BY u.id`,
    [id]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const user = result.rows[0];
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    phone: user.phone,
    role: user.role,
    stationIds: user.station_ids,
    twoFactorEnabled: user.two_factor_enabled,
    preferences: user.preferences,
    createdAt: user.created_at,
    lastLoginAt: user.last_login_at,
  };
};

export const findUserByUsername = async (username: string): Promise<UserWithPassword | null> => {
  const result = await query(
    `SELECT u.id, u.username, u.email, u.phone, u.role, u.password_hash,
            u.two_factor_enabled, u.two_factor_secret, u.preferences, 
            u.created_at, u.last_login_at
     FROM users u
     WHERE u.username = $1`,
    [username]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const user = result.rows[0];
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    phone: user.phone,
    role: user.role,
    passwordHash: user.password_hash,
    twoFactorEnabled: user.two_factor_enabled,
    twoFactorSecret: user.two_factor_secret,
    preferences: user.preferences,
    createdAt: user.created_at,
    lastLoginAt: user.last_login_at,
  };
};

export const findUserByEmail = async (email: string): Promise<User | null> => {
  const result = await query(
    `SELECT u.id, u.username, u.email, u.phone, u.role, u.two_factor_enabled, 
            u.preferences, u.created_at, u.last_login_at,
            COALESCE(array_agg(us.station_id) FILTER (WHERE us.station_id IS NOT NULL), '{}') as station_ids
     FROM users u
     LEFT JOIN user_stations us ON u.id = us.user_id
     WHERE u.email = $1
     GROUP BY u.id`,
    [email]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const user = result.rows[0];
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    phone: user.phone,
    role: user.role,
    stationIds: user.station_ids,
    twoFactorEnabled: user.two_factor_enabled,
    preferences: user.preferences,
    createdAt: user.created_at,
    lastLoginAt: user.last_login_at,
  };
};

export const updateUser = async (id: string, input: UpdateUserInput): Promise<User | null> => {
  const updates: string[] = [];
  const values: any[] = [];
  let paramIndex = 1;

  if (input.email !== undefined) {
    updates.push(`email = $${paramIndex++}`);
    values.push(input.email);
  }

  if (input.phone !== undefined) {
    updates.push(`phone = $${paramIndex++}`);
    values.push(input.phone);
  }

  if (input.role !== undefined) {
    updates.push(`role = $${paramIndex++}`);
    values.push(input.role);
  }

  if (input.twoFactorEnabled !== undefined) {
    updates.push(`two_factor_enabled = $${paramIndex++}`);
    values.push(input.twoFactorEnabled);
  }

  if (input.twoFactorSecret !== undefined) {
    updates.push(`two_factor_secret = $${paramIndex++}`);
    values.push(input.twoFactorSecret);
  }

  if (input.preferences !== undefined) {
    updates.push(`preferences = $${paramIndex++}`);
    values.push(JSON.stringify(input.preferences));
  }

  if (updates.length === 0) {
    return findUserById(id);
  }

  values.push(id);

  await query(
    `UPDATE users SET ${updates.join(', ')}, updated_at = NOW() WHERE id = $${paramIndex}`,
    values
  );

  // Update station associations if provided
  if (input.stationIds !== undefined) {
    await query('DELETE FROM user_stations WHERE user_id = $1', [id]);
    
    if (input.stationIds.length > 0) {
      const stationValues = input.stationIds.map((_stationId, idx) => 
        `($1, $${idx + 2})`
      ).join(', ');
      
      await query(
        `INSERT INTO user_stations (user_id, station_id) VALUES ${stationValues}`,
        [id, ...input.stationIds]
      );
    }
  }

  return findUserById(id);
};

export const updateLastLogin = async (id: string): Promise<void> => {
  await query(
    'UPDATE users SET last_login_at = NOW() WHERE id = $1',
    [id]
  );
};

export const updatePassword = async (id: string, newPassword: string): Promise<void> => {
  const passwordHash = await hashPassword(newPassword);
  await query(
    'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
    [passwordHash, id]
  );
};

export const deleteUser = async (id: string): Promise<boolean> => {
  const result = await query('DELETE FROM users WHERE id = $1', [id]);
  return result.rowCount !== null && result.rowCount > 0;
};

export const listUsers = async (filters?: {
  role?: UserRole;
  stationId?: string;
  limit?: number;
  offset?: number;
}): Promise<User[]> => {
  let queryText = `
    SELECT u.id, u.username, u.email, u.phone, u.role, u.two_factor_enabled, 
           u.preferences, u.created_at, u.last_login_at,
           COALESCE(array_agg(us.station_id) FILTER (WHERE us.station_id IS NOT NULL), '{}') as station_ids
    FROM users u
    LEFT JOIN user_stations us ON u.id = us.user_id
  `;

  const conditions: string[] = [];
  const values: any[] = [];
  let paramIndex = 1;

  if (filters?.role) {
    conditions.push(`u.role = $${paramIndex++}`);
    values.push(filters.role);
  }

  if (filters?.stationId) {
    conditions.push(`us.station_id = $${paramIndex++}`);
    values.push(filters.stationId);
  }

  if (conditions.length > 0) {
    queryText += ` WHERE ${conditions.join(' AND ')}`;
  }

  queryText += ' GROUP BY u.id ORDER BY u.created_at DESC';

  if (filters?.limit) {
    queryText += ` LIMIT $${paramIndex++}`;
    values.push(filters.limit);
  }

  if (filters?.offset) {
    queryText += ` OFFSET $${paramIndex++}`;
    values.push(filters.offset);
  }

  const result = await query(queryText, values);

  return result.rows.map(user => ({
    id: user.id,
    username: user.username,
    email: user.email,
    phone: user.phone,
    role: user.role,
    stationIds: user.station_ids,
    twoFactorEnabled: user.two_factor_enabled,
    preferences: user.preferences,
    createdAt: user.created_at,
    lastLoginAt: user.last_login_at,
  }));
};
