import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import { config } from '../config';

export interface TwoFactorSecret {
  secret: string;
  qrCode: string;
  backupCodes: string[];
}

export const generateTwoFactorSecret = async (username: string): Promise<TwoFactorSecret> => {
  // Generate secret
  const secret = speakeasy.generateSecret({
    name: `${config.twoFactor.issuer} (${username})`,
    issuer: config.twoFactor.issuer,
    length: 32,
  });

  // Generate QR code
  const qrCode = await QRCode.toDataURL(secret.otpauth_url!);

  // Generate backup codes
  const backupCodes = generateBackupCodes(8);

  return {
    secret: secret.base32,
    qrCode,
    backupCodes,
  };
};

export const verifyTwoFactorToken = (secret: string, token: string): boolean => {
  return speakeasy.totp.verify({
    secret,
    encoding: 'base32',
    token,
    window: config.twoFactor.window,
  });
};

export const generateBackupCodes = (count: number = 8): string[] => {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    // Generate 8-character alphanumeric code
    const code = Math.random().toString(36).substring(2, 10).toUpperCase();
    codes.push(code);
  }
  return codes;
};

export const hashBackupCode = async (code: string): Promise<string> => {
  const bcrypt = await import('bcrypt');
  return bcrypt.hash(code, 10);
};

export const verifyBackupCode = async (code: string, hash: string): Promise<boolean> => {
  const bcrypt = await import('bcrypt');
  return bcrypt.compare(code, hash);
};
