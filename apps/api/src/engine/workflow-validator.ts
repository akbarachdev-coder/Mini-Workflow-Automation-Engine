import type { NodeDefinition, Workflow } from '@flowforge/shared';
import { GraphCycleError, resolveWorkflowGraph } from './graph-resolver.js';

export interface WorkflowValidationError {
  code: string;
  message: string;
  nodeId?: string;
  edgeId?: string;
}

export interface WorkflowValidationResult {
  valid: boolean;
  errors: WorkflowValidationError[];
}

export function validateWorkflow(
  workflow: Workflow,
  getDefinition: (type: string, version?: number) => NodeDefinition | undefined
): WorkflowValidationResult {
  const errors: WorkflowValidationError[] = [];

  if (workflow.nodes.length === 0) {
    errors.push({
      code: 'EMPTY_WORKFLOW',
      message: 'Workflow must contain at least one node.',
    });
    return { valid: false, errors };
  }

  const nodeIds = new Set(workflow.nodes.map((n) => n.id));
  let triggerCount = 0;

  for (const node of workflow.nodes) {
    const def = getDefinition(node.type, node.version);
    if (!def) {
      errors.push({
        code: 'UNKNOWN_NODE_TYPE',
        message: `Unknown node type "${node.type}" (v${node.version}).`,
        nodeId: node.id,
      });
      continue;
    }

    if (def.category === 'trigger') {
      triggerCount++;
    }

    for (const field of def.configSchema) {
      if (!field.required) continue;
      const val = node.config[field.key];
      const isEmpty =
        val === undefined ||
        val === null ||
        (typeof val === 'string' && val.trim() === '');
      if (isEmpty) {
        errors.push({
          code: 'MISSING_REQUIRED_CONFIG',
          message: `Node "${node.label ?? def.name}" is missing required field "${field.label}".`,
          nodeId: node.id,
        });
      }
    }
  }

  if (triggerCount === 0) {
    errors.push({
      code: 'MISSING_TRIGGER',
      message: 'Workflow must contain at least one Trigger node.',
    });
  }

  for (const edge of workflow.edges) {
    if (!nodeIds.has(edge.source)) {
      errors.push({
        code: 'INVALID_EDGE_SOURCE',
        message: `Edge "${edge.id}" references missing source node "${edge.source}".`,
        edgeId: edge.id,
      });
    }
    if (!nodeIds.has(edge.target)) {
      errors.push({
        code: 'INVALID_EDGE_TARGET',
        message: `Edge "${edge.id}" references missing target node "${edge.target}".`,
        edgeId: edge.id,
      });
    }
    if (edge.source === edge.target) {
      errors.push({
        code: 'SELF_LOOP',
        message: `Edge "${edge.id}" cannot connect a node to itself.`,
        edgeId: edge.id,
      });
    }
  }

  if (errors.length === 0) {
    try {
      resolveWorkflowGraph(workflow);
    } catch (err) {
      if (err instanceof GraphCycleError) {
        errors.push({
          code: 'CYCLE_DETECTED',
          message: err.message,
        });
      } else {
        throw err;
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
