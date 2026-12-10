import { z } from 'zod';

export const NodeCategorySchema = z.enum([
  'trigger',
  'core',
  'logic',
  'data',
  'integration',
  'utility',
]);

export const NodeFieldTypeSchema = z.enum([
  'string',
  'number',
  'boolean',
  'select',
  'textarea',
  'json',
  'credential',
]);

export const NodeConfigFieldSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  type: NodeFieldTypeSchema,
  required: z.boolean().default(false),
  defaultValue: z.unknown().optional(),
  placeholder: z.string().optional(),
  description: z.string().optional(),
  options: z
    .array(
      z.object({
        label: z.string(),
        value: z.string(),
      })
    )
    .optional(),
});

export const NodePortSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
});

export const NodeDefinitionSchema = z.object({
  type: z.string().min(1),
  version: z.number().int().positive().default(1),
  name: z.string().min(1),
  description: z.string(),
  category: NodeCategorySchema,
  icon: z.string().optional(),
  inputs: z.array(NodePortSchema),
  outputs: z.array(NodePortSchema),
  configSchema: z.array(NodeConfigFieldSchema),
});

export type NodeCategory = z.infer<typeof NodeCategorySchema>;
export type NodeFieldType = z.infer<typeof NodeFieldTypeSchema>;
export type NodeConfigField = z.infer<typeof NodeConfigFieldSchema>;
export type NodePort = z.infer<typeof NodePortSchema>;
export type NodeDefinition = z.infer<typeof NodeDefinitionSchema>;
