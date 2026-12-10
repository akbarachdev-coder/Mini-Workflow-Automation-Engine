import { z } from 'zod';

export const PositionSchema = z.object({
  x: z.number(),
  y: z.number(),
});

export const WorkflowNodeSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  version: z.number().int().positive().default(1),
  label: z.string().optional(),
  position: PositionSchema,
  config: z.record(z.string(), z.unknown()).default({}),
});

export const WorkflowEdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  sourceHandle: z.string().nullable().optional(),
  targetHandle: z.string().nullable().optional(),
});

export const WorkflowSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  version: z.number().int().positive().default(1),
  active: z.boolean().default(false),
  nodes: z.array(WorkflowNodeSchema).max(100),
  edges: z.array(WorkflowEdgeSchema),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const CreateWorkflowInputSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  nodes: z.array(WorkflowNodeSchema).max(100).optional(),
  edges: z.array(WorkflowEdgeSchema).optional(),
});

export const UpdateWorkflowInputSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(500).optional(),
  nodes: z.array(WorkflowNodeSchema).max(100).optional(),
  edges: z.array(WorkflowEdgeSchema).optional(),
});

export type Position = z.infer<typeof PositionSchema>;
export type WorkflowNode = z.infer<typeof WorkflowNodeSchema>;
export type WorkflowEdge = z.infer<typeof WorkflowEdgeSchema>;
export type Workflow = z.infer<typeof WorkflowSchema>;
export type CreateWorkflowInput = z.infer<typeof CreateWorkflowInputSchema>;
export type UpdateWorkflowInput = z.infer<typeof UpdateWorkflowInputSchema>;
