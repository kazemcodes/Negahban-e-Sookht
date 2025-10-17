import jwt from 'jsonwebtoken';
import { config } from '../config';
import { UserRole } from '@fuelshield/shared';

export interface TokenPayload {
  userId: string;
  username: string;
  role: UserRole;
  stationIds: string[];
  sessionId: string;
}

export interface RefreshTokenPayload {
  userId: string;
  sessionId: string;
}

export const generateAccessToken = (payload: TokenPayload): string => {
  return jwt.sign(payload, config.jwt.accessSecret, {
    expiresIn: config.jwt.accessTokenExpiry,
    issuer: 'fuelshield-user-service',
    audience: 'fuelshield-api',
  } as any);
};

export const generateRefreshToken = (payload: RefreshTokenPayload): string => {
  return jwt.sign(payload, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshTokenExpiry,
    issuer: 'fuelshield-user-service',
    audience: 'fuelshield-api',
  } as any);
};

export const verifyAccessToken = (token: string): TokenPayload => {
  try {
    const decoded = jwt.verify(token, config.jwt.accessSecret, {
      issuer: 'fuelshield-user-service',
      audience: 'fuelshield-api',
    }) as TokenPayload;
    return decoded;
  } catch (error) {
    throw new Error('Invalid or expired access token');
  }
};

export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
  try {
    const decoded = jwt.verify(token, config.jwt.refreshSecret, {
      issuer: 'fuelshield-user-service',
      audience: 'fuelshield-api',
    }) as RefreshTokenPayload;
    return decoded;
  } catch (error) {
    throw new Error('Invalid or expired refresh token');
  }
};
