import type { FastifyInstance } from 'fastify';
import {
  CreateWorkflowInputSchema,
  UpdateWorkflowInputSchema,
  type WsEvent,
} from '@flowforge/shared';
import type { ExecutionEngine } from '../engine/execution-engine.js';
import type { NodeRegistry } from '../engine/node-registry.js';
import { validateWorkflow } from '../engine/workflow-validator.js';
import type { SchedulerService } from '../scheduler/scheduler-service.js';
import type { WorkflowRepository } from '../storage/workflow-repository.js';

interface WorkflowRouteDeps {
  workflowRepo: WorkflowRepository;
  registry: NodeRegistry;
  engine: ExecutionEngine;
  scheduler: SchedulerService;
  broadcast: (event: WsEvent) => void;
}

export async function registerWorkflowRoutes(
  app: FastifyInstance,
  deps: WorkflowRouteDeps
): Promise<void> {
  const { workflowRepo, registry, engine, scheduler, broadcast } = deps;

  app.get('/api/workflows', async () => {
    const workflows = await workflowRepo.list();
    return { workflows };
  });

  app.post('/api/workflows', async (req, reply) => {
    const parsed = CreateWorkflowInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Invalid workflow payload', issues: parsed.error.issues });
    }
    const workflow = await workflowRepo.create(parsed.data);
    return reply.code(201).send({ workflow });
  });

  app.get<{ Params: { id: string } }>('/api/workflows/:id', async (req, reply) => {
    const workflow = await workflowRepo.getById(req.params.id);
    if (!workflow) {
      return reply.code(404).send({ error: 'Workflow not found' });
    }
    return { workflow };
  });

  app.put<{ Params: { id: string } }>('/api/workflows/:id', async (req, reply) => {
    const parsed = UpdateWorkflowInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Invalid update payload', issues: parsed.error.issues });
    }
    const updated = await workflowRepo.update(req.params.id, parsed.data);
    if (!updated) {
      return reply.code(404).send({ error: 'Workflow not found' });
    }
    if (updated.active) {
      scheduler.scheduleWorkflow(updated);
    }
    return { workflow: updated };
  });

  app.delete<{ Params: { id: string } }>('/api/workflows/:id', async (req, reply) => {
    scheduler.unscheduleWorkflow(req.params.id);
    const deleted = await workflowRepo.delete(req.params.id);
    if (!deleted) {
      return reply.code(404).send({ error: 'Workflow not found' });
    }
    return { deleted: true };
  });

  app.post<{ Params: { id: string } }>('/api/workflows/:id/validate', async (req, reply) => {
    const workflow = await workflowRepo.getById(req.params.id);
    if (!workflow) {
      return reply.code(404).send({ error: 'Workflow not found' });
    }
    const result = validateWorkflow(workflow, (type, version) =>
      registry.getDefinition(type, version)
    );
    return result;
  });

  app.post<{ Params: { id: string } }>('/api/workflows/:id/execute', async (req, reply) => {
    const workflow = await workflowRepo.getById(req.params.id);
    if (!workflow) {
      return reply.code(404).send({ error: 'Workflow not found' });
    }

    const validation = validateWorkflow(workflow, (type, version) =>
      registry.getDefinition(type, version)
    );
    if (!validation.valid) {
      return reply.code(400).send({ error: 'Workflow validation failed', validation });
    }

    const execution = await engine.execute(workflow, {
      triggerType: 'manual',
      initialPayload: req.body ?? {},
      onEvent: broadcast,
    });

    return { execution };
  });

  app.post<{ Params: { id: string } }>('/api/workflows/:id/activate', async (req, reply) => {
    const updated = await workflowRepo.setActive(req.params.id, true);
    if (!updated) {
      return reply.code(404).send({ error: 'Workflow not found' });
    }
    try {
      scheduler.scheduleWorkflow(updated);
    } catch (err) {
      await workflowRepo.setActive(req.params.id, false);
      return reply.code(400).send({ error: err instanceof Error ? err.message : 'Schedule error' });
    }
    return { workflow: updated };
  });

  app.post<{ Params: { id: string } }>('/api/workflows/:id/deactivate', async (req, reply) => {
    scheduler.unscheduleWorkflow(req.params.id);
    const updated = await workflowRepo.setActive(req.params.id, false);
    if (!updated) {
      return reply.code(404).send({ error: 'Workflow not found' });
    }
    return { workflow: updated };
  });
}
