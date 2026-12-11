import type { FastifyInstance } from 'fastify';
import type { WsEvent } from '@flowforge/shared';
import type { ExecutionEngine } from '../engine/execution-engine.js';
import type { WorkflowRepository } from '../storage/workflow-repository.js';

interface WebhookRouteDeps {
  workflowRepo: WorkflowRepository;
  engine: ExecutionEngine;
  broadcast: (event: WsEvent) => void;
}

export async function registerWebhookRoutes(
  app: FastifyInstance,
  deps: WebhookRouteDeps
): Promise<void> {
  const { workflowRepo, engine, broadcast } = deps;

  app.all<{ Params: { path: string } }>('/webhooks/:path', async (req, reply) => {
    const targetPath = req.params.path;
    const method = req.method.toUpperCase();
    const workflows = await workflowRepo.list();

    const matched = workflows.filter((wf) => {
      if (!wf.active) return false;
      return wf.nodes.some((n) => {
        if (n.type !== 'webhook-trigger') return false;
        const nodePath = String(n.config['path'] ?? '').replace(/^\/+/, '');
        const nodeMethod = String(n.config['method'] ?? 'POST').toUpperCase();
        return nodePath === targetPath && nodeMethod === method;
      });
    });

    if (matched.length === 0) {
      return reply.code(404).send({
        error: `No active webhook trigger found for ${method} /webhooks/${targetPath}`,
      });
    }

    const executions = await Promise.all(
      matched.map((wf) =>
        engine.execute(wf, {
          triggerType: 'webhook',
          initialPayload: {
            method,
            path: targetPath,
            query: req.query ?? {},
            body: req.body ?? {},
          },
          onEvent: broadcast,
        })
      )
    );

    return {
      triggered: executions.length,
      executions: executions.map((ex) => ({
        executionId: ex.executionId,
        workflowId: ex.workflowId,
        status: ex.status,
      })),
    };
  });
}
