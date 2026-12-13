import type { Server as SocketIOServer } from 'socket.io';
import { db } from '../db/store.ts';
import type { AuditLogRecord, NotificationRecord } from '../../src/types/trade.ts';

let ioInstance: SocketIOServer | null = null;

export function setSocketServer(io: SocketIOServer) {
  ioInstance = io;
}

export function getSocketServer(): SocketIOServer | null {
  return ioInstance;
}

export async function recordAudit(params: {
  actorUserId?: string;
  actorEmail?: string;
  companyId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
}): Promise<AuditLogRecord> {
  return db.insert<Omit<AuditLogRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'AuditLogs',
    {
      actorUserId: params.actorUserId,
      actorEmail: params.actorEmail,
      companyId: params.companyId,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      details: params.details,
      ipAddress: params.ipAddress,
    },
    'aud'
  );
}

export async function notifyUser(params: {
  userId: string;
  companyId?: string;
  type: NotificationRecord['type'];
  title: string;
  body: string;
  linkView?: string;
}): Promise<NotificationRecord> {
  const notif = await db.insert<Omit<NotificationRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Notifications',
    {
      userId: params.userId,
      companyId: params.companyId,
      type: params.type,
      title: params.title,
      body: params.body,
      linkView: params.linkView,
      read: false,
    },
    'ntf'
  );

  if (ioInstance) {
    ioInstance.to(`user:${params.userId}`).emit('notification:new', notif);
  }
  return notif;
}
