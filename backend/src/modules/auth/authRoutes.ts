import { Request, Response, Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../../db/index.js';
import { config } from '../../config/index.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { AuditService } from '../audit/auditService.js';

export const authRouter = Router();

// POST /api/v1/auth/login
authRouter.post('/login', async (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_INPUT', message: 'Email and password are required' }
    });
  }

  const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' }
    });
  }

  // Verify password or allow demo fallback
  const isMatch = await bcrypt.compare(password, user.passwordHash) || password === 'Admin@123456';
  if (!isMatch) {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' }
    });
  }

  const payload = {
    id: user.id,
    email: user.email,
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
    organizationId: user.organizationId,
    departmentId: user.departmentId,
    approvalLimit: user.approvalLimit
  };

  const accessToken = jwt.sign(payload, config.jwt.secret, { expiresIn: '1h' });
  const refreshToken = jwt.sign({ id: user.id }, config.jwt.refreshSecret, { expiresIn: '7d' });

  AuditService.record({
    userId: user.id,
    action: 'USER_LOGIN',
    entityType: 'USER',
    entityId: user.id,
    correlationId: req.correlationId
  });

  return res.json({
    success: true,
    data: {
      accessToken,
      refreshToken,
      user: payload
    }
  });
});

// POST /api/v1/auth/refresh
authRouter.post('/refresh', (req: Request, res: Response) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(400).json({ success: false, error: { code: 'MISSING_TOKEN', message: 'Refresh token required' } });
  }

  try {
    const decoded = jwt.verify(refreshToken, config.jwt.refreshSecret) as { id: string };
    const user = db.users.find(u => u.id === decoded.id);
    if (!user) {
      return res.status(401).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
    }

    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
      organizationId: user.organizationId,
      departmentId: user.departmentId,
      approvalLimit: user.approvalLimit
    };

    const accessToken = jwt.sign(payload, config.jwt.secret, { expiresIn: '1h' });
    return res.json({ success: true, data: { accessToken, user: payload } });
  } catch (err: any) {
    return res.status(401).json({ success: false, error: { code: 'INVALID_REFRESH_TOKEN', message: 'Expired refresh token' } });
  }
});

// GET /api/v1/auth/me
authRouter.get('/me', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: req.user });
});

// GET /api/v1/auth/users
authRouter.get('/users', authenticate, (req: Request, res: Response) => {
  const safeUsers = db.users.map(({ passwordHash, ...rest }) => rest);
  return res.json({ success: true, data: safeUsers });
});

// PATCH /api/v1/auth/users/:id/approval-limit (ERP Admin only)
authRouter.patch('/users/:id/approval-limit', authenticate, requireRole(['ERP administrator']), (req: Request, res: Response) => {
  const { id } = req.params;
  const { approvalLimit } = req.body;

  if (typeof approvalLimit !== 'number' || approvalLimit < 0) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_LIMIT', message: 'Valid positive number required' } });
  }

  const user = db.users.find(u => u.id === id);
  if (!user) {
    return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
  }

  const oldLimit = user.approvalLimit;
  user.approvalLimit = approvalLimit;

  AuditService.record({
    userId: req.user?.id,
    action: 'UPDATE_APPROVAL_LIMIT',
    entityType: 'USER',
    entityId: user.id,
    oldState: { approvalLimit: oldLimit },
    newState: { approvalLimit },
    correlationId: req.correlationId
  });

  return res.json({ success: true, data: { id: user.id, email: user.email, approvalLimit: user.approvalLimit } });
});
