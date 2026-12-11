import type { NodeDefinition } from '@flowforge/shared';

export interface NodeExecutionContextView {
  executionId: string;
  workflowId: string;
  variables: Record<string, unknown>;
  nodeOutputs: Record<string, unknown>;
  prevOutput: unknown;
  signal: AbortSignal;
  log: (level: 'info' | 'warn' | 'error', message: string) => void;
  resolveCredential: (credentialId: string) => Promise<Record<string, string> | null>;
}

export interface NodeExecuteInput {
  nodeId: string;
  config: Record<string, unknown>;
  context: NodeExecutionContextView;
}

export interface NodeExecuteOutput {
  output: unknown;
  activeOutputHandle?: string;
}

export interface NodeExecutor {
  execute(input: NodeExecuteInput): Promise<NodeExecuteOutput>;
}

interface RegisteredNode {
  definition: NodeDefinition;
  executor: NodeExecutor;
}

export class NodeRegistry {
  private readonly registry = new Map<string, RegisteredNode>();

  private makeKey(type: string, version = 1): string {
    return `${type}@${version}`;
  }

  register(definition: NodeDefinition, executor: NodeExecutor): void {
    const key = this.makeKey(definition.type, definition.version);
    this.registry.set(key, { definition, executor });
  }

  getDefinition(type: string, version = 1): NodeDefinition | undefined {
    return this.registry.get(this.makeKey(type, version))?.definition;
  }

  getExecutor(type: string, version = 1): NodeExecutor | undefined {
    return this.registry.get(this.makeKey(type, version))?.executor;
  }

  listDefinitions(): NodeDefinition[] {
    return Array.from(this.registry.values()).map((item) => item.definition);
  }
}
