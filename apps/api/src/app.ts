import Fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import type { WsEvent } from '@flowforge/shared';

interface WsClient {
  readyState: number;
  OPEN: number;
  send(data: string): void;
  on(event: 'close', listener: () => void): void;
}
import { loadConfig } from './config.js';
import { ExecutionEngine } from './engine/execution-engine.js';
import { NodeRegistry } from './engine/node-registry.js';
import { registerMvpNodes } from './engine/nodes/mvp-nodes.js';
import { registerCredentialRoutes } from './routes/credentials.js';
import { registerExecutionRoutes } from './routes/executions.js';
import { registerWebhookRoutes } from './routes/webhooks.js';
import { registerWorkflowRoutes } from './routes/workflows.js';
import { SchedulerService } from './scheduler/scheduler-service.js';
import { CredentialRepository } from './storage/credential-repository.js';
import { ExecutionRepository } from './storage/execution-repository.js';
import { WorkflowRepository } from './storage/workflow-repository.js';

export async function buildApp(overrideDataDir?: string) {
  const config = loadConfig();
  const dataDir = overrideDataDir ?? config.dataDir;

  const app = Fastify({
    logger: {
      level: config.logLevel,
      transport:
        process.env['NODE_ENV'] !== 'production'
          ? { target: 'pino-pretty', options: { colorize: true } }
          : undefined,
    },
  });

  await app.register(cors, {
    origin: config.corsOrigin,
  });

  await app.register(websocket);

  const wsClients = new Set<WsClient>();
  const broadcast = (event: WsEvent) => {
    const payload = JSON.stringify(event);
    for (const client of wsClients) {
      if (client.readyState === client.OPEN) {
        client.send(payload);
      }
    }
  };

  const registry = new NodeRegistry();
  registerMvpNodes(registry);

  const workflowRepo = new WorkflowRepository(dataDir);
  const executionRepo = new ExecutionRepository(dataDir);
  const credentialRepo = new CredentialRepository(dataDir);
  const engine = new ExecutionEngine(registry, executionRepo, credentialRepo);
  const scheduler = new SchedulerService(workflowRepo, engine, broadcast);

  await scheduler.restoreActiveSchedules();

  if (config.authToken) {
    app.addHook('preHandler', async (req, reply) => {
      if (!req.url.startsWith('/api/') || req.url === '/api/health') {
        return;
      }
      const auth = req.headers.authorization;
      if (auth !== `Bearer ${config.authToken}`) {
        return reply.code(401).send({ error: 'Unauthorized' });
      }
    });
  }

  app.addHook('onClose', async () => {
    scheduler.stopAll();
  });

  // Health check
  app.get('/api/health', async () => {
    return {
      status: 'ok',
      service: 'flowforge-api',
      timestamp: new Date().toISOString(),
    };
  });

  // Available node definitions from NodeRegistry
  app.get('/api/nodes', async () => {
    return {
      nodes: registry.listDefinitions(),
    };
  });

  await registerWorkflowRoutes(app, {
    workflowRepo,
    registry,
    engine,
    scheduler,
    broadcast,
  });

  await registerExecutionRoutes(app, {
    executionRepo,
    engine,
  });

  await registerCredentialRoutes(app, credentialRepo);

  await registerWebhookRoutes(app, {
    workflowRepo,
    engine,
    broadcast,
  });

  // WebSocket endpoint for real-time execution monitoring
  app.get('/ws', { websocket: true }, (socket, req) => {
    const origin = req.headers.origin;
    if (origin && origin !== config.corsOrigin) {
      app.log.warn({ origin }, 'Rejected WebSocket connection from disallowed origin');
      socket.close(1008, 'Origin not allowed');
      return;
    }

    wsClients.add(socket);
    socket.on('close', () => {
      wsClients.delete(socket);
    });

    socket.send(
      JSON.stringify({
        type: 'connection.ready',
        timestamp: new Date().toISOString(),
      })
    );
  });

  return { app, config, workflowRepo, executionRepo, credentialRepo, registry, engine };
}
