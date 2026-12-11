import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'flowforge-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('Workflow Engine & API integration', () => {
  it('validates, saves, executes IF branching, and persists execution history', async () => {
    const dataDir = await makeTempDir();
    const { app } = await buildApp(dataDir);

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/workflows',
      payload: {
        name: 'Branching Test',
        nodes: [
          { id: 't1', type: 'manual-trigger', version: 1, position: { x: 0, y: 0 }, config: {} },
          {
            id: 'v1',
            type: 'set-variables',
            version: 1,
            position: { x: 200, y: 0 },
            config: { variables: '{"score": 90}' },
          },
          {
            id: 'if1',
            type: 'if-condition',
            version: 1,
            position: { x: 400, y: 0 },
            config: { leftValue: '{{vars.score}}', operator: 'gt', rightValue: '80' },
          },
          {
            id: 'trueNode',
            type: 'json-transform',
            version: 1,
            position: { x: 600, y: -50 },
            config: { mapping: '{"branch": "passed"}' },
          },
          {
            id: 'falseNode',
            type: 'json-transform',
            version: 1,
            position: { x: 600, y: 50 },
            config: { mapping: '{"branch": "failed"}' },
          },
        ],
        edges: [
          { id: 'e1', source: 't1', target: 'v1' },
          { id: 'e2', source: 'v1', target: 'if1' },
          { id: 'e3', source: 'if1', target: 'trueNode', sourceHandle: 'true' },
          { id: 'e4', source: 'if1', target: 'falseNode', sourceHandle: 'false' },
        ],
      },
    });

    expect(createRes.statusCode).toBe(201);
    const created = createRes.json() as { workflow: { id: string } };

    const execRes = await app.inject({
      method: 'POST',
      url: `/api/workflows/${created.workflow.id}/execute`,
      payload: {},
    });

    expect(execRes.statusCode).toBe(200);
    const execBody = execRes.json() as {
      execution: {
        executionId: string;
        status: string;
        nodeResults: Record<string, { status: string; output?: unknown }>;
      };
    };

    expect(execBody.execution.status).toBe('completed');
    expect(execBody.execution.nodeResults['trueNode']?.status).toBe('completed');
    expect(execBody.execution.nodeResults['falseNode']?.status).toBe('skipped');

    const historyRes = await app.inject({
      method: 'GET',
      url: `/api/executions/${execBody.execution.executionId}`,
    });
    expect(historyRes.statusCode).toBe(200);

    await app.close();
  });

  it('handles concurrent workflow updates safely without corrupting JSON', async () => {
    const dataDir = await makeTempDir();
    const { app } = await buildApp(dataDir);

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/workflows',
      payload: { name: 'Concurrent Test' },
    });
    const { workflow } = createRes.json() as { workflow: { id: string } };

    const updates = Array.from({ length: 10 }, (_, idx) =>
      app.inject({
        method: 'PUT',
        url: `/api/workflows/${workflow.id}`,
        payload: { name: `Concurrent ${idx}` },
      })
    );

    const results = await Promise.all(updates);
    for (const res of results) {
      expect(res.statusCode).toBe(200);
    }

    const getRes = await app.inject({
      method: 'GET',
      url: `/api/workflows/${workflow.id}`,
    });
    expect(getRes.statusCode).toBe(200);

    await app.close();
  });
});
