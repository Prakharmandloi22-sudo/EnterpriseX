import { db } from '../../db/index.js';
import { v4 as uuidv4 } from 'uuid';

export interface AuditLogEntry {
  id: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId: string;
  oldState?: any;
  newState?: any;
  correlationId?: string;
  timestamp: string;
}

export class AuditService {
  static record(entry: {
    userId?: string;
    action: string;
    entityType: string;
    entityId: string;
    oldState?: any;
    newState?: any;
    correlationId?: string;
  }): AuditLogEntry {
    const log: AuditLogEntry = {
      id: `aud-${uuidv4().substring(0, 8)}`,
      userId: entry.userId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      oldState: entry.oldState ? JSON.parse(JSON.stringify(entry.oldState)) : null,
      newState: entry.newState ? JSON.parse(JSON.stringify(entry.newState)) : null,
      correlationId: entry.correlationId,
      timestamp: new Date().toISOString()
    };
    db.auditLogs.unshift(log);
    return log;
  }

  static getHistory(entityType?: string, entityId?: string): AuditLogEntry[] {
    let logs = db.auditLogs;
    if (entityType) {
      logs = logs.filter(l => l.entityType.toLowerCase() === entityType.toLowerCase());
    }
    if (entityId) {
      logs = logs.filter(l => l.entityId === entityId);
    }
    return logs;
  }
}
