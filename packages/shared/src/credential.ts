import { z } from 'zod';

export const CredentialTypeSchema = z.enum(['telegram', 'http-bearer', 'custom']);

export const CredentialSummarySchema = z.object({
  credentialId: z.string().min(1),
  name: z.string().min(1).max(100),
  type: CredentialTypeSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const CreateCredentialInputSchema = z.object({
  name: z.string().min(1).max(100),
  type: CredentialTypeSchema,
  data: z.record(z.string(), z.string()),
});

export type CredentialType = z.infer<typeof CredentialTypeSchema>;
export type CredentialSummary = z.infer<typeof CredentialSummarySchema>;
export type CreateCredentialInput = z.infer<typeof CreateCredentialInputSchema>;
