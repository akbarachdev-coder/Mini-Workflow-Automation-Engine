import { describe, expect, it } from 'vitest';
import type { Workflow } from '@flowforge/shared';
import { GraphCycleError, resolveWorkflowGraph } from '../engine/graph-resolver.js';

function makeWorkflow(
  nodes: Array<{ id: string; type?: string }>,
  edges: Array<{ id: string; source: string; target: string }>
): Workflow {
  const now = new Date().toISOString();
  return {
    id: 'wf_test',
    name: 'Test Workflow',
    version: 1,
    active: false,
    createdAt: now,
    updatedAt: now,
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.type ?? 'manual-trigger',
      version: 1,
      position: { x: 0, y: 0 },
      config: {},
    })),
    edges,
  };
}

describe('resolveWorkflowGraph', () => {
  it('resolves a linear DAG in topological order', () => {
    const wf = makeWorkflow(
      [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      [
        { id: 'e1', source: 'a', target: 'b' },
        { id: 'e2', source: 'b', target: 'c' },
      ]
    );
    const { order } = resolveWorkflowGraph(wf);
    expect(order.map((n) => n.id)).toEqual(['a', 'b', 'c']);
  });

  it('detects circular dependencies and throws GraphCycleError', () => {
    const wf = makeWorkflow(
      [{ id: 'a' }, { id: 'b' }],
      [
        { id: 'e1', source: 'a', target: 'b' },
        { id: 'e2', source: 'b', target: 'a' },
      ]
    );
    expect(() => resolveWorkflowGraph(wf)).toThrow(GraphCycleError);
  });
});
