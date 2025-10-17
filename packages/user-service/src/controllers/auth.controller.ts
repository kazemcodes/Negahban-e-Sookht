import { Request, Response } from 'express';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import * as userModel from '../models/user.model';
import * as sessionModel from '../models/session.model';
import { comparePassword, validatePasswordStrength } from '../utils/password';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { verifyTwoFactorToken } from '../utils/two-factor';

const LoginSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(1),
  twoFactorToken: z.string().optional(),
});

const RegisterSchema = z.object({
  username: z.string().min(3).max(50),
  email: z.string().email(),
  password: z.string().min(8),
  phone: z.string().optional(),
  role: z.enum(['ATTENDANT', 'MANAGER', 'REGIONAL_ADMIN', 'LAW_ENFORCEMENT']),
  stationIds: z.array(z.string().uuid()),
});

const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password, twoFactorToken } = LoginSchema.parse(req.body);

    // Find user
    const user = await userModel.findUserByUsername(username);
    if (!user) {
      res.status(401).json({
        error: 'Authentication failed',
        message: 'Invalid username or password',
      });
      return;
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({
        error: 'Authentication failed',
        message: 'Invalid username or password',
      });
      return;
    }

    // Check 2FA if enabled
    if (user.twoFactorEnabled) {
      if (!twoFactorToken) {
        res.status(401).json({
          error: 'Two-factor authentication required',
          message: 'Please provide a two-factor authentication token',
          requiresTwoFactor: true,
        });
        return;
      }

      if (!user.twoFactorSecret) {
        res.status(500).json({
          error: 'Configuration error',
          message: '2FA is enabled but secret is missing',
        });
        return;
      }

      const isTokenValid = verifyTwoFactorToken(user.twoFactorSecret, twoFactorToken);
      if (!isTokenValid) {
        res.status(401).json({
          error: 'Authentication failed',
          message: 'Invalid two-factor authentication token',
        });
        return;
      }
    }

    // Get user's station IDs
    const fullUser = await userModel.findUserById(user.id);
    if (!fullUser) {
      res.status(500).json({ error: 'User data retrieval failed' });
      return;
    }

    // Generate session ID
    const sessionId = randomUUID();

    // Generate tokens
    const accessToken = generateAccessToken({
      userId: fullUser.id,
      username: fullUser.username,
      role: fullUser.role,
      stationIds: fullUser.stationIds,
      sessionId,
    });

    const refreshToken = generateRefreshToken({
      userId: fullUser.id,
      sessionId,
    });

    // Store session
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    await sessionModel.createSession(
      fullUser.id,
      refreshToken,
      req.ip || 'unknown',
      req.headers['user-agent'] || 'unknown',
      expiresAt
    );

    // Update last login
    await userModel.updateLastLogin(fullUser.id);

    res.json({
      accessToken,
      refreshToken,
      user: {
        id: fullUser.id,
        username: fullUser.username,
        email: fullUser.email,
        role: fullUser.role,
        stationIds: fullUser.stationIds,
        twoFactorEnabled: fullUser.twoFactorEnabled,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: 'Validation error',
        details: error.errors,
      });
      return;
    }

    console.error('Login error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An error occurred during login',
    });
  }
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const input = RegisterSchema.parse(req.body);

    // Validate password strength
    const passwordValidation = validatePasswordStrength(input.password);
    if (!passwordValidation.valid) {
      res.status(400).json({
        error: 'Weak password',
        message: 'Password does not meet security requirements',
        details: passwordValidation.errors,
      });
      return;
    }

    // Check if username exists
    const existingUser = await userModel.findUserByUsername(input.username);
    if (existingUser) {
      res.status(409).json({
        error: 'Username already exists',
        message: 'Please choose a different username',
      });
      return;
    }

    // Check if email exists
    const existingEmail = await userModel.findUserByEmail(input.email);
    if (existingEmail) {
      res.status(409).json({
        error: 'Email already exists',
        message: 'This email is already registered',
      });
      return;
    }

    // Create user
    const user = await userModel.createUser(input);

    // Check if role requires 2FA (Requirement 13.2)
    const requires2FA = input.role === 'REGIONAL_ADMIN' || input.role === 'LAW_ENFORCEMENT';

    res.status(201).json({
      message: 'User created successfully',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        stationIds: user.stationIds,
      },
      ...(requires2FA && {
        warning: 'Two-factor authentication is required for this role. Please enable 2FA immediately.',
        requires2FA: true,
      }),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: 'Validation error',
        details: error.errors,
      });
      return;
    }

    console.error('Registration error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An error occurred during registration',
    });
  }
};

export const refreshAccessToken = async (req: Request, res: Response): Promise<void> => {
  try {
    const { refreshToken } = RefreshTokenSchema.parse(req.body);

    // Verify refresh token
    const payload = verifyRefreshToken(refreshToken);

    // Check if session exists
    const session = await sessionModel.findSessionByRefreshToken(refreshToken);
    if (!session) {
      res.status(401).json({
        error: 'Invalid refresh token',
        message: 'Session not found or expired',
      });
      return;
    }

    // Get user data
    const user = await userModel.findUserById(payload.userId);
    if (!user) {
      res.status(401).json({
        error: 'User not found',
        message: 'The user associated with this token no longer exists',
      });
      return;
    }

    // Generate new access token
    const accessToken = generateAccessToken({
      userId: user.id,
      username: user.username,
      role: user.role,
      stationIds: user.stationIds,
      sessionId: payload.sessionId,
    });

    res.json({
      accessToken,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: 'Validation error',
        details: error.errors,
      });
      return;
    }

    console.error('Token refresh error:', error);
    res.status(401).json({
      error: 'Invalid refresh token',
      message: 'Failed to refresh access token',
    });
  }
};

export const logout = async (req: Request, res: Response): Promise<void> => {
  try {
    const { refreshToken } = RefreshTokenSchema.parse(req.body);

    // Delete session
    await sessionModel.deleteSession(refreshToken);

    res.json({
      message: 'Logged out successfully',
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An error occurred during logout',
    });
  }
};

export const verifyToken = async (req: Request, res: Response): Promise<void> => {
  // This endpoint is called by the API Gateway to verify tokens
  // The authentication middleware will have already verified the token
  const user = (req as any).user;
  
  if (!user) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid token',
    });
    return;
  }

  res.json({
    valid: true,
    user,
  });
};
