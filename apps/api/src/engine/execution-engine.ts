import crypto from 'node:crypto';
import type {
  ExecutionLogEntry,
  ExecutionRecord,
  NodeExecutionResult,
  Workflow,
  WsEvent,
} from '@flowforge/shared';
import type { CredentialRepository } from '../storage/credential-repository.js';
import type { ExecutionRepository } from '../storage/execution-repository.js';
import { resolveWorkflowGraph } from './graph-resolver.js';
import type { NodeRegistry } from './node-registry.js';
import { sanitizeErrorMessage, sanitizeForLog } from './security.js';
import { validateWorkflow } from './workflow-validator.js';

export interface ExecutionOptions {
  triggerType?: 'manual' | 'schedule' | 'webhook';
  initialPayload?: unknown;
  nodeTimeoutMs?: number;
  executionTimeoutMs?: number;
  onEvent?: (event: WsEvent) => void;
}

export class ExecutionEngine {
  private readonly activeControllers = new Map<string, AbortController>();

  constructor(
    private readonly registry: NodeRegistry,
    private readonly executionRepo: ExecutionRepository,
    private readonly credentialRepo?: CredentialRepository
  ) {}

  cancel(executionId: string): boolean {
    const controller = this.activeControllers.get(executionId);
    if (!controller) return false;
    controller.abort(new Error('Cancelled by user'));
    return true;
  }

  async execute(workflow: Workflow, options: ExecutionOptions = {}): Promise<ExecutionRecord> {
    const validation = validateWorkflow(workflow, (type, version) =>
      this.registry.getDefinition(type, version)
    );
    if (!validation.valid) {
      throw new Error(
        `Workflow validation failed: ${validation.errors.map((e) => e.message).join('; ')}`
      );
    }

    const { order, adjacency } = resolveWorkflowGraph(workflow);
    const executionId = `exec_${crypto.randomUUID().slice(0, 12)}`;
    const startedAt = new Date().toISOString();
    const triggerType = options.triggerType ?? 'manual';

    const nodeTimeoutMs = options.nodeTimeoutMs ?? 30_000;
    const executionTimeoutMs = options.executionTimeoutMs ?? 300_000;

    const rootController = new AbortController();
    this.activeControllers.set(executionId, rootController);
    const executionTimer = setTimeout(
      () => rootController.abort(new Error('Workflow execution timed out')),
      executionTimeoutMs
    );

    const nodeResults: Record<string, NodeExecutionResult> = {};
    const nodeOutputs: Record<string, unknown> = {};
    const variables: Record<string, unknown> = {};
    const logs: ExecutionLogEntry[] = [];

    const emit = (event: WsEvent) => {
      options.onEvent?.(event);
    };

    const addLog = (level: 'info' | 'warn' | 'error', message: string, nodeId?: string) => {
      logs.push({
        timestamp: new Date().toISOString(),
        level,
        nodeId,
        message: sanitizeErrorMessage(message),
      });
    };

    // Track which nodes are activated (roots/triggers start activated; downstream nodes activate via chosen edges)
    const activatedNodes = new Set<string>();
    for (const node of order) {
      const def = this.registry.getDefinition(node.type, node.version);
      if (def?.category === 'trigger') {
        activatedNodes.add(node.id);
      }
    }

    let finalStatus: ExecutionRecord['status'] = 'completed';
    let lastOutput: unknown = options.initialPayload ?? {};

    emit({
      type: 'execution.started',
      executionId,
      workflowId: workflow.id,
      timestamp: startedAt,
    });

    try {
      for (const node of order) {
        if (rootController.signal.aborted) {
          finalStatus = 'cancelled';
          break;
        }

        if (!activatedNodes.has(node.id)) {
          nodeResults[node.id] = {
            nodeId: node.id,
            status: 'skipped',
          };
          continue;
        }

        const executor = this.registry.getExecutor(node.type, node.version);
        if (!executor) {
          throw new Error(`No executor registered for "${node.type}"`);
        }

        const nodeStartedAt = new Date().toISOString();
        nodeResults[node.id] = {
          nodeId: node.id,
          status: 'running',
          startedAt: nodeStartedAt,
        };

        emit({
          type: 'node.started',
          executionId,
          nodeId: node.id,
          timestamp: nodeStartedAt,
        });

        const nodeController = new AbortController();
        const onRootAbort = () => nodeController.abort(rootController.signal.reason);
        rootController.signal.addEventListener('abort', onRootAbort, { once: true });
        const nodeTimer = setTimeout(
          () => nodeController.abort(new Error(`Node "${node.id}" timed out after ${nodeTimeoutMs}ms`)),
          nodeTimeoutMs
        );

        try {
          const result = await executor.execute({
            nodeId: node.id,
            config: node.config,
            context: {
              executionId,
              workflowId: workflow.id,
              variables,
              nodeOutputs,
              prevOutput: lastOutput,
              signal: nodeController.signal,
              log: (level, msg) => addLog(level, msg, node.id),
              resolveCredential: async (credentialId) =>
                this.credentialRepo ? this.credentialRepo.getDecrypted(credentialId) : null,
            },
          });

          const sanitizedOutput = sanitizeForLog(result.output);
          nodeOutputs[node.id] = result.output;
          lastOutput = result.output;

          const nodeCompletedAt = new Date().toISOString();
          nodeResults[node.id] = {
            nodeId: node.id,
            status: 'completed',
            startedAt: nodeStartedAt,
            completedAt: nodeCompletedAt,
            output: sanitizedOutput,
          };

          emit({
            type: 'node.completed',
            executionId,
            nodeId: node.id,
            output: sanitizedOutput,
            timestamp: nodeCompletedAt,
          });

          const activeHandle = result.activeOutputHandle ?? 'main';
          for (const edge of adjacency.get(node.id) ?? []) {
            if (!edge.sourceHandle || edge.sourceHandle === activeHandle) {
              activatedNodes.add(edge.target);
            }
          }
        } catch (err) {
          const safeError = sanitizeErrorMessage(err);
          const nodeFailedAt = new Date().toISOString();
          nodeResults[node.id] = {
            nodeId: node.id,
            status: 'failed',
            startedAt: nodeStartedAt,
            completedAt: nodeFailedAt,
            error: safeError,
          };
          addLog('error', safeError, node.id);

          emit({
            type: 'node.failed',
            executionId,
            nodeId: node.id,
            error: safeError,
            timestamp: nodeFailedAt,
          });

          finalStatus = rootController.signal.aborted ? 'cancelled' : 'failed';
          break;
        } finally {
          clearTimeout(nodeTimer);
          rootController.signal.removeEventListener('abort', onRootAbort);
        }
      }
    } finally {
      clearTimeout(executionTimer);
      this.activeControllers.delete(executionId);
    }

    const completedAt = new Date().toISOString();
    const record: ExecutionRecord = {
      executionId,
      workflowId: workflow.id,
      triggerType,
      status: finalStatus,
      startedAt,
      completedAt,
      nodeResults,
      logs,
    };

    await this.executionRepo.save(record);

    emit({
      type: 'execution.completed',
      executionId,
      workflowId: workflow.id,
      status: finalStatus,
      timestamp: completedAt,
    });

    return record;
  }
}
