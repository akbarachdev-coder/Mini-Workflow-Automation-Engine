import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'flowforge-cred-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('Encrypted Credentials & Webhook Trigger', () => {
  it('encrypts credentials at rest and never leaks secrets in list API', async () => {
    const dataDir = await makeTempDir();
    const { app, credentialRepo } = await buildApp(dataDir);

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/credentials',
      payload: {
        name: 'Bot Prod',
        type: 'telegram',
        data: { botToken: '999999:SECRET_TOKEN' },
      },
    });
    expect(createRes.statusCode).toBe(201);
    const { credential } = createRes.json() as { credential: { credentialId: string } };

    // Raw file on disk must not contain plaintext secret
    const rawOnDisk = await fs.readFile(
      path.join(dataDir, 'credentials', `${credential.credentialId}.json`),
      'utf8'
    );
    expect(rawOnDisk).not.toContain('SECRET_TOKEN');

    // List endpoint must not return ciphertext or plaintext
    const listRes = await app.inject({ method: 'GET', url: '/api/credentials' });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body).not.toContain('SECRET_TOKEN');

    // Internal decryption returns the original payload
    const decrypted = await credentialRepo.getDecrypted(credential.credentialId);
    expect(decrypted?.['botToken']).toBe('999999:SECRET_TOKEN');

    await app.close();
  });

  it('triggers active workflows via POST /webhooks/:path', async () => {
    const dataDir = await makeTempDir();
    const { app } = await buildApp(dataDir);

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/workflows',
      payload: {
        name: 'Webhook Flow',
        nodes: [
          {
            id: 'wh1',
            type: 'webhook-trigger',
            version: 1,
            position: { x: 0, y: 0 },
            config: { path: 'order-created', method: 'POST' },
          },
          {
            id: 't1',
            type: 'json-transform',
            version: 1,
            position: { x: 250, y: 0 },
            config: { mapping: '{"receivedId": "{{prev.body.orderId}}"}' },
          },
        ],
        edges: [{ id: 'e1', source: 'wh1', target: 't1' }],
      },
    });
    const { workflow } = createRes.json() as { workflow: { id: string } };

    // Inactive workflow should 404
    const inactiveRes = await app.inject({
      method: 'POST',
      url: '/webhooks/order-created',
      payload: { orderId: 'ORD-42' },
    });
    expect(inactiveRes.statusCode).toBe(404);

    // Activate workflow
    const activateRes = await app.inject({
      method: 'POST',
      url: `/api/workflows/${workflow.id}/activate`,
    });
    expect(activateRes.statusCode).toBe(200);

    // Active webhook triggers execution
    const hookRes = await app.inject({
      method: 'POST',
      url: '/webhooks/order-created',
      payload: { orderId: 'ORD-42' },
    });
    expect(hookRes.statusCode).toBe(200);
    const body = hookRes.json() as { triggered: number; executions: Array<{ status: string }> };
    expect(body.triggered).toBe(1);
    expect(body.executions[0]?.status).toBe('completed');

    await app.close();
  });
});
