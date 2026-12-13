import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { Server as SocketIOServer } from 'socket.io';
import swaggerUi from 'swagger-ui-express';
import { createServer as createViteServer } from 'vite';

import { db } from './server/db/store.ts';
import { verifyAccessToken } from './server/middleware/auth.ts';
import { setSocketServer } from './server/services/audit.ts';
import { resolveSafeStoragePath } from './server/services/storageService.ts';
import { openApiSpec } from './server/docs/openapi.ts';

import authRoutes from './server/routes/authRoutes.ts';
import companyRoutes from './server/routes/companyRoutes.ts';
import marketplaceRoutes from './server/routes/marketplaceRoutes.ts';
import messagingRoutes from './server/routes/messagingRoutes.ts';
import operationsRoutes from './server/routes/operationsRoutes.ts';
import ecosystemRoutes from './server/routes/ecosystemRoutes.ts';

export async function createAppServer() {
  await db.init();

  const app = express();
  app.set('trust proxy', 1);

  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: {
      origin: true,
      credentials: true,
    },
  });
  setSocketServer(io);

  // Track live connected users for messaging presence
  const onlineUsers = new Map<string, Set<string>>();

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token || typeof token !== 'string') {
        return next(new Error('Authentication required'));
      }
      const decoded = verifyAccessToken(token);
      (socket as any).user = decoded;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const user = (socket as any).user as { userId: string; companyId?: string };
    socket.join(`user:${user.userId}`);
    if (user.companyId) {
      socket.join(`company:${user.companyId}`);
    }

    if (!onlineUsers.has(user.userId)) onlineUsers.set(user.userId, new Set());
    onlineUsers.get(user.userId)!.add(socket.id);
    io.emit('presence:update', { onlineUserIds: Array.from(onlineUsers.keys()) });

    socket.on('conversation:join', (conversationId: string) => {
      if (typeof conversationId === 'string') {
        socket.join(`conv:${conversationId}`);
      }
    });

    socket.on('typing:start', (payload: { conversationId: string; name: string }) => {
      if (payload?.conversationId) {
        socket.to(`conv:${payload.conversationId}`).emit('typing:update', {
          conversationId: payload.conversationId,
          userId: user.userId,
          name: payload.name,
          isTyping: true,
        });
      }
    });

    socket.on('typing:stop', (payload: { conversationId: string }) => {
      if (payload?.conversationId) {
        socket.to(`conv:${payload.conversationId}`).emit('typing:update', {
          conversationId: payload.conversationId,
          userId: user.userId,
          isTyping: false,
        });
      }
    });

    socket.on('disconnect', () => {
      const set = onlineUsers.get(user.userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) onlineUsers.delete(user.userId);
      }
      io.emit('presence:update', { onlineUserIds: Array.from(onlineUsers.keys()) });
    });
  });

  // Security middleware (iframe-compatible CSP/frameguard settings for AI Studio preview)
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  const allowedOrigin = process.env.APP_URL?.trim();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (!allowedOrigin || allowedOrigin === 'MY_APP_URL' || origin === allowedOrigin) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true, limit: '4mb' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use('/api/auth', authLimiter);
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'TradeBridge Global',
      dbMode: db.getMode(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.get('/api/openapi.json', (_req, res) => res.json(openApiSpec));

  // Public uploaded files (logos/product photos) with strict path confinement
  app.get('/api/files/public/:filename', (req, res) => {
    const safePath = resolveSafeStoragePath('public', req.params.filename);
    if (!safePath || !fs.existsSync(safePath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    res.sendFile(safePath);
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/companies', companyRoutes);
  app.use('/api/marketplace', marketplaceRoutes);
  app.use('/api/messaging', messagingRoutes);
  app.use('/api/operations', operationsRoutes);
  app.use('/api/ecosystem', ecosystemRoutes);

  return { app, server, io };
}

async function startServer() {
  const { app, server } = await createAppServer();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`TradeBridge Global server running at http://0.0.0.0:${port} (DB mode: ${db.getMode()})`);
  });
}

// Only start listener when executed directly (not imported by Vitest)
const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.js'));

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Failed to start TradeBridge Global server:', err);
    process.exit(1);
  });
}
