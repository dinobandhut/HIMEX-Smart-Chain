import crypto from 'node:crypto';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env';
import { runMigrations } from './db/migrate';
import { pool } from './db/pool';
import { ChainIndexer } from './indexer/chainIndexer';
import { metricsRegistry } from './metrics/prometheus';
import { createRpcGatewayRouter } from './rpc/gateway';
import { getUpstreamHealthSummary } from './rpc/gethClient';
import { createExplorerRouter } from './api/routes';
import { createMiningRouter } from './api/miningRoutes';
import { createAdminRouter } from './api/adminRoutes';
import { startCommunityNodeMonitor, stopCommunityNodeMonitor } from './config/communityInfra';

function isLoopbackIp(ip: string | undefined): boolean {
  if (!ip) return false;
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

function timingSafeBearerMatch(header: string | undefined, expected: string): boolean {
  if (!header || !header.startsWith('Bearer ') || !expected) return false;
  const provided = Buffer.from(header.slice(7).trim(), 'utf8');
  const target = Buffer.from(expected, 'utf8');
  if (provided.length !== target.length) return false;
  return crypto.timingSafeEqual(provided, target);
}

async function bootstrap(): Promise<void> {
  await runMigrations();

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? '*' : env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-wallet-address'],
    })
  );
  app.use(express.json({ limit: '1mb' }));

  const apiLimiter = rateLimit({
    windowMs: 60_000,
    max: 240,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const indexer = new ChainIndexer();

  app.get('/healthz', (_req, res) => {
    res.json({
      status: 'ok',
      chain: 'HIMEX Smart Chain',
      chainId: env.CHAIN_ID,
      failover: getUpstreamHealthSummary(),
    });
  });

  app.get('/metrics', async (req, res) => {
    const allowed =
      (env.METRICS_TOKEN && timingSafeBearerMatch(req.headers.authorization, env.METRICS_TOKEN)) ||
      (!env.METRICS_TOKEN && isLoopbackIp(req.socket.remoteAddress));
    if (!allowed) {
      res.status(403).json({ error: 'Metrics endpoint restricted to internal monitoring' });
      return;
    }
    res.set('Content-Type', metricsRegistry.contentType);
    res.end(await metricsRegistry.metrics());
  });

  app.use('/rpc', createRpcGatewayRouter());
  app.use('/api/v1', apiLimiter, createExplorerRouter());
  app.use('/api/v1/mining', apiLimiter, createMiningRouter());
  app.use('/api/v1/admin', createAdminRouter(indexer));

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[server] Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  const server = app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`[server] HIMEX Explorer & RPC Gateway listening on port ${env.PORT} (Chain ID ${env.CHAIN_ID})`);
  });

  await indexer.start();
  if (env.COMMUNITY_PROBE_ENABLED) {
    startCommunityNodeMonitor({
      expectedChainId: env.CHAIN_ID,
      intervalMs: env.COMMUNITY_PROBE_INTERVAL_MS,
      referenceAddress: env.OWNER_ADDRESS,
    });
  }

  const shutdown = async () => {
    console.log('[server] Graceful shutdown initiated...');
    stopCommunityNodeMonitor();
    indexer.stop();
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

bootstrap().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
