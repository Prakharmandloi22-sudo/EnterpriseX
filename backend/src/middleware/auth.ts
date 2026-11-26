import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { AuthenticatedUser } from './requestLogger.js';

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication token missing or invalid',
        correlationId: req.correlationId
      }
    });
  }

  const token = authHeader.substring(7);
  try {
    const decoded = jwt.verify(token, config.jwt.secret) as AuthenticatedUser;
    req.user = decoded;
    next();
  } catch (err: any) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_TOKEN',
        message: 'Session has expired or is invalid. Please sign in again.',
        correlationId: req.correlationId
      }
    });
  }
}

export function requireRole(allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'User not authenticated', correlationId: req.correlationId }
      });
    }

    const userRole = req.user.role.toLowerCase();
    const isAllowed = allowedRoles.some(r => r.toLowerCase() === userRole || userRole === 'erp administrator');

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Access denied. Requires one of roles: [${allowedRoles.join(', ')}]`,
          correlationId: req.correlationId
        }
      });
    }

    next();
  };
}

export function requireApprovalLimit(amountExtractor: (req: Request) => number) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } });
    }

    const amount = amountExtractor(req);
    // ERP Administrator has override authorization
    if (req.user.role.toLowerCase() === 'erp administrator') {
      return next();
    }

    if (req.user.approvalLimit < amount) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'APPROVAL_LIMIT_EXCEEDED',
          message: `Transaction amount ($${amount.toFixed(2)}) exceeds your authorized approval limit of $${req.user.approvalLimit.toFixed(2)}. Escalation required.`,
          correlationId: req.correlationId
        }
      });
    }

    next();
  };
}
