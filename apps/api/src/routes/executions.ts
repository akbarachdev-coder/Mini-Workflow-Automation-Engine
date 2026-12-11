import type { FastifyInstance } from 'fastify';
import type { ExecutionEngine } from '../engine/execution-engine.js';
import type { ExecutionRepository } from '../storage/execution-repository.js';

interface ExecutionRouteDeps {
  executionRepo: ExecutionRepository;
  engine: ExecutionEngine;
}

export async function registerExecutionRoutes(
  app: FastifyInstance,
  deps: ExecutionRouteDeps
): Promise<void> {
  const { executionRepo, engine } = deps;

  app.get('/api/executions', async () => {
    const executions = await executionRepo.list();
    return { executions };
  });

  app.get<{ Params: { id: string } }>('/api/executions/:id', async (req, reply) => {
    const execution = await executionRepo.getById(req.params.id);
    if (!execution) {
      return reply.code(404).send({ error: 'Execution not found' });
    }
    return { execution };
  });

  app.post<{ Params: { id: string } }>('/api/executions/:id/cancel', async (req, reply) => {
    const cancelled = engine.cancel(req.params.id);
    if (!cancelled) {
      return reply.code(404).send({ error: 'Active execution not found' });
    }
    return { cancelled: true };
  });
}
