import type { Workflow, WorkflowEdge, WorkflowNode } from '@flowforge/shared';

export interface GraphResolutionResult {
  order: WorkflowNode[];
  adjacency: Map<string, WorkflowEdge[]>;
  inDegree: Map<string, number>;
}

export class GraphCycleError extends Error {
  constructor(message = 'Workflow contains a circular dependency (cycle)') {
    super(message);
    this.name = 'GraphCycleError';
  }
}

/**
 * Resolves a workflow DAG into a topological execution order and detects cycles.
 */
export function resolveWorkflowGraph(workflow: Workflow): GraphResolutionResult {
  const nodeMap = new Map<string, WorkflowNode>();
  const adjacency = new Map<string, WorkflowEdge[]>();
  const inDegree = new Map<string, number>();

  for (const node of workflow.nodes) {
    nodeMap.set(node.id, node);
    adjacency.set(node.id, []);
    inDegree.set(node.id, 0);
  }

  for (const edge of workflow.edges) {
    if (!nodeMap.has(edge.source) || !nodeMap.has(edge.target)) {
      continue;
    }
    adjacency.get(edge.source)!.push(edge);
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
  }

  // Kahn's algorithm for topological sort + cycle detection
  const queue: string[] = [];
  for (const [nodeId, deg] of inDegree.entries()) {
    if (deg === 0) {
      queue.push(nodeId);
    }
  }

  const order: WorkflowNode[] = [];
  const tempInDegree = new Map(inDegree);

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const node = nodeMap.get(currentId);
    if (node) {
      order.push(node);
    }

    for (const edge of adjacency.get(currentId) ?? []) {
      const nextDeg = (tempInDegree.get(edge.target) ?? 0) - 1;
      tempInDegree.set(edge.target, nextDeg);
      if (nextDeg === 0) {
        queue.push(edge.target);
      }
    }
  }

  if (order.length !== workflow.nodes.length) {
    throw new GraphCycleError();
  }

  return { order, adjacency, inDegree };
}
