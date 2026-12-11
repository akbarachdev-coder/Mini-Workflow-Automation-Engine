import type { FastifyInstance } from 'fastify';
import { CreateCredentialInputSchema } from '@flowforge/shared';
import type { CredentialRepository } from '../storage/credential-repository.js';

export async function registerCredentialRoutes(
  app: FastifyInstance,
  credentialRepo: CredentialRepository
): Promise<void> {
  app.get('/api/credentials', async () => {
    const credentials = await credentialRepo.list();
    return { credentials };
  });

  app.post('/api/credentials', async (req, reply) => {
    const parsed = CreateCredentialInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'Invalid credential payload', issues: parsed.error.issues });
    }
    const credential = await credentialRepo.create(parsed.data);
    return reply.code(201).send({ credential });
  });

  app.delete<{ Params: { id: string } }>('/api/credentials/:id', async (req, reply) => {
    const deleted = await credentialRepo.delete(req.params.id);
    if (!deleted) {
      return reply.code(404).send({ error: 'Credential not found' });
    }
    return { deleted: true };
  });
}
