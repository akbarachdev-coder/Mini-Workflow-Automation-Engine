import { z } from 'zod';

export const ExecutionStatusSchema = z.enum([
  'pending',
  'running',
  'completed',
  'failed',
  'cancelled',
]);

export const NodeExecutionStatusSchema = z.enum([
  'pending',
  'running',
  'completed',
  'failed',
  'skipped',
]);

export const ExecutionLogEntrySchema = z.object({
  timestamp: z.string().datetime(),
  level: z.enum(['info', 'warn', 'error']),
  nodeId: z.string().optional(),
  message: z.string(),
});

export const NodeExecutionResultSchema = z.object({
  nodeId: z.string(),
  status: NodeExecutionStatusSchema,
  startedAt: z.string().datetime().optional(),
  completedAt: z.string().datetime().optional(),
  output: z.unknown().optional(),
  error: z.string().optional(),
});

export const ExecutionRecordSchema = z.object({
  executionId: z.string().min(1),
  workflowId: z.string().min(1),
  triggerType: z.enum(['manual', 'schedule', 'webhook']),
  status: ExecutionStatusSchema,
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
  nodeResults: z.record(z.string(), NodeExecutionResultSchema),
  logs: z.array(ExecutionLogEntrySchema),
});

export const WsEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('execution.started'),
    executionId: z.string(),
    workflowId: z.string(),
    timestamp: z.string().datetime(),
  }),
  z.object({
    type: z.literal('node.started'),
    executionId: z.string(),
    nodeId: z.string(),
    timestamp: z.string().datetime(),
  }),
  z.object({
    type: z.literal('node.completed'),
    executionId: z.string(),
    nodeId: z.string(),
    output: z.unknown().optional(),
    timestamp: z.string().datetime(),
  }),
  z.object({
    type: z.literal('node.failed'),
    executionId: z.string(),
    nodeId: z.string(),
    error: z.string(),
    timestamp: z.string().datetime(),
  }),
  z.object({
    type: z.literal('execution.completed'),
    executionId: z.string(),
    workflowId: z.string(),
    status: ExecutionStatusSchema,
    timestamp: z.string().datetime(),
  }),
]);

export type ExecutionStatus = z.infer<typeof ExecutionStatusSchema>;
export type NodeExecutionStatus = z.infer<typeof NodeExecutionStatusSchema>;
export type ExecutionLogEntry = z.infer<typeof ExecutionLogEntrySchema>;
export type NodeExecutionResult = z.infer<typeof NodeExecutionResultSchema>;
export type ExecutionRecord = z.infer<typeof ExecutionRecordSchema>;
export type WsEvent = z.infer<typeof WsEventSchema>;
