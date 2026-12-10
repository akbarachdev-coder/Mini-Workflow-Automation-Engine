import Fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import { loadConfig } from './config.js';
import { getDefaultNodeDefinitions } from './engine/default-nodes.js';

export async function buildApp() {
  const config = loadConfig();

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

  // Health check
  app.get('/api/health', async () => {
    return {
      status: 'ok',
      service: 'flowforge-api',
      timestamp: new Date().toISOString(),
    };
  });

  // Available node definitions (stubbed from MVP registry for Minggu 1)
  app.get('/api/nodes', async () => {
    return {
      nodes: getDefaultNodeDefinitions(),
    };
  });

  // WebSocket endpoint for real-time execution monitoring
  app.get('/ws', { websocket: true }, (socket, req) => {
    const origin = req.headers.origin;
    if (origin && origin !== config.corsOrigin) {
      app.log.warn({ origin }, 'Rejected WebSocket connection from disallowed origin');
      socket.close(1008, 'Origin not allowed');
      return;
    }

    socket.send(
      JSON.stringify({
        type: 'connection.ready',
        timestamp: new Date().toISOString(),
      })
    );
  });

  return { app, config };
}
