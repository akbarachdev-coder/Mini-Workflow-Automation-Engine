import { create } from 'zustand';
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from '@xyflow/react';
import type {
  CredentialSummary,
  CredentialType,
  ExecutionRecord,
  NodeDefinition,
  NodeExecutionStatus,
  Workflow,
  WsEvent,
} from '@flowforge/shared';

export interface FlowNodeData extends Record<string, unknown> {
  nodeType: string;
  label: string;
  category: NodeDefinition['category'];
  inputs: NodeDefinition['inputs'];
  outputs: NodeDefinition['outputs'];
  config: Record<string, unknown>;
}

export type AppView = 'editor' | 'workflows' | 'executions' | 'settings';

interface ValidationErrorItem {
  code: string;
  message: string;
  nodeId?: string;
}

interface WorkflowState {
  activeView: AppView;
  workflowId: string | null;
  workflowName: string;
  isDirty: boolean;
  isBusy: boolean;
  nodes: Node<FlowNodeData>[];
  edges: Edge[];
  selectedNodeId: string | null;
  nodeDefinitions: NodeDefinition[];
  nodeStatuses: Record<string, NodeExecutionStatus>;
  validationErrors: ValidationErrorItem[];
  statusBanner: { kind: 'success' | 'error' | 'info'; text: string } | null;
  workflowsList: Workflow[];
  executionsList: ExecutionRecord[];
  credentialsList: CredentialSummary[];

  setActiveView: (view: AppView) => void;
  setWorkflowName: (name: string) => void;
  setNodeDefinitions: (defs: NodeDefinition[]) => void;
  onNodesChange: (changes: NodeChange<Node<FlowNodeData>>[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;
  addNodeFromDefinition: (def: NodeDefinition, position?: { x: number; y: number }) => void;
  selectNode: (nodeId: string | null) => void;
  updateNodeConfig: (nodeId: string, key: string, value: unknown) => void;
  updateNodeLabel: (nodeId: string, label: string) => void;
  deleteNode: (nodeId: string) => void;
  newWorkflow: () => void;
  loadWorkflow: (wf: Workflow) => void;
  fetchWorkflows: () => Promise<void>;
  fetchExecutions: () => Promise<void>;
  fetchCredentials: () => Promise<void>;
  createCredential: (name: string, type: CredentialType, data: Record<string, string>) => Promise<boolean>;
  deleteCredentialById: (id: string) => Promise<void>;
  saveWorkflow: () => Promise<Workflow | null>;
  importWorkflowJson: (jsonText: string) => Promise<void>;
  toggleWorkflowActive: (wf: Workflow) => Promise<void>;
  validateCurrentWorkflow: () => Promise<boolean>;
  executeCurrentWorkflow: () => Promise<void>;
  deleteWorkflowById: (id: string) => Promise<void>;
  applyWsEvent: (event: WsEvent) => void;
  clearBanner: () => void;
}

export const useWorkflowStore = create<WorkflowState>((set, get) => ({
  activeView: 'editor',
  workflowId: null,
  workflowName: 'Untitled Workflow',
  isDirty: false,
  isBusy: false,
  nodes: [],
  edges: [],
  selectedNodeId: null,
  nodeDefinitions: [],
  nodeStatuses: {},
  validationErrors: [],
  statusBanner: null,
  workflowsList: [],
  executionsList: [],
  credentialsList: [],

  setActiveView: (activeView) => set({ activeView }),
  setWorkflowName: (workflowName) => set({ workflowName, isDirty: true }),
  setNodeDefinitions: (nodeDefinitions) => set({ nodeDefinitions }),
  clearBanner: () => set({ statusBanner: null }),

  onNodesChange: (changes) =>
    set((state) => ({
      nodes: applyNodeChanges(changes, state.nodes),
      isDirty: true,
    })),

  onEdgesChange: (changes) =>
    set((state) => ({
      edges: applyEdgeChanges(changes, state.edges),
      isDirty: true,
    })),

  onConnect: (connection) =>
    set((state) => ({
      edges: addEdge({ ...connection, animated: false }, state.edges),
      isDirty: true,
    })),

  addNodeFromDefinition: (def, position) => {
    const existing = get().nodes;
    const id = `${def.type}-${Date.now().toString(36)}`;
    const defaultConfig: Record<string, unknown> = {};
    for (const field of def.configSchema) {
      if (field.defaultValue !== undefined) {
        defaultConfig[field.key] = field.defaultValue;
      }
    }

    const pos = position ?? {
      x: 160 + (existing.length % 4) * 60,
      y: 120 + (existing.length % 4) * 50,
    };

    const newNode: Node<FlowNodeData> = {
      id,
      type: 'flowNode',
      position: pos,
      data: {
        nodeType: def.type,
        label: def.name,
        category: def.category,
        inputs: def.inputs,
        outputs: def.outputs,
        config: defaultConfig,
      },
    };

    set({
      nodes: [...existing, newNode],
      selectedNodeId: id,
      isDirty: true,
    });
  },

  selectNode: (selectedNodeId) => set({ selectedNodeId }),

  updateNodeConfig: (nodeId, key, value) =>
    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === nodeId
          ? {
              ...node,
              data: {
                ...node.data,
                config: {
                  ...node.data.config,
                  [key]: value,
                },
              },
            }
          : node
      ),
      isDirty: true,
    })),

  updateNodeLabel: (nodeId, label) =>
    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === nodeId ? { ...node, data: { ...node.data, label } } : node
      ),
      isDirty: true,
    })),

  deleteNode: (nodeId) =>
    set((state) => ({
      nodes: state.nodes.filter((n) => n.id !== nodeId),
      edges: state.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
      selectedNodeId: state.selectedNodeId === nodeId ? null : state.selectedNodeId,
      isDirty: true,
    })),

  newWorkflow: () =>
    set({
      activeView: 'editor',
      workflowId: null,
      workflowName: 'Untitled Workflow',
      isDirty: false,
      nodes: [],
      edges: [],
      selectedNodeId: null,
      nodeStatuses: {},
      validationErrors: [],
      statusBanner: null,
    }),

  loadWorkflow: (wf) => {
    const defs = get().nodeDefinitions;
    const mappedNodes: Node<FlowNodeData>[] = wf.nodes.map((n) => {
      const def = defs.find((d) => d.type === n.type);
      return {
        id: n.id,
        type: 'flowNode',
        position: n.position,
        data: {
          nodeType: n.type,
          label: n.label ?? def?.name ?? n.type,
          category: def?.category ?? 'core',
          inputs: def?.inputs ?? [{ id: 'main', label: 'Input' }],
          outputs: def?.outputs ?? [{ id: 'main', label: 'Output' }],
          config: n.config,
        },
      };
    });

    const mappedEdges: Edge[] = wf.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? undefined,
      targetHandle: e.targetHandle ?? undefined,
    }));

    set({
      activeView: 'editor',
      workflowId: wf.id,
      workflowName: wf.name,
      isDirty: false,
      nodes: mappedNodes,
      edges: mappedEdges,
      selectedNodeId: null,
      nodeStatuses: {},
      validationErrors: [],
      statusBanner: null,
    });
  },

  fetchWorkflows: async () => {
    const res = await fetch('/api/workflows');
    if (!res.ok) return;
    const data = (await res.json()) as { workflows: Workflow[] };
    set({ workflowsList: data.workflows });
  },

  fetchExecutions: async () => {
    const res = await fetch('/api/executions');
    if (!res.ok) return;
    const data = (await res.json()) as { executions: ExecutionRecord[] };
    set({ executionsList: data.executions });
  },

  fetchCredentials: async () => {
    const res = await fetch('/api/credentials');
    if (!res.ok) return;
    const data = (await res.json()) as { credentials: CredentialSummary[] };
    set({ credentialsList: data.credentials });
  },

  createCredential: async (name, type, data) => {
    const res = await fetch('/api/credentials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, type, data }),
    });
    if (!res.ok) return false;
    await get().fetchCredentials();
    set({ statusBanner: { kind: 'success', text: `Credential "${name}" saved encrypted.` } });
    return true;
  },

  deleteCredentialById: async (id) => {
    await fetch(`/api/credentials/${id}`, { method: 'DELETE' });
    await get().fetchCredentials();
  },

  saveWorkflow: async () => {
    const { workflowId, workflowName, nodes, edges } = get();
    set({ isBusy: true, statusBanner: null });

    const payload = {
      name: workflowName.trim() || 'Untitled Workflow',
      nodes: nodes.map((n) => ({
        id: n.id,
        type: n.data.nodeType,
        version: 1,
        label: n.data.label,
        position: n.position,
        config: n.data.config,
      })),
      edges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle ?? null,
        targetHandle: e.targetHandle ?? null,
      })),
    };

    try {
      const res = await fetch(workflowId ? `/api/workflows/${workflowId}` : '/api/workflows', {
        method: workflowId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        set({
          isBusy: false,
          statusBanner: { kind: 'error', text: 'Failed to save workflow.' },
        });
        return null;
      }

      const data = (await res.json()) as { workflow: Workflow };
      set({
        workflowId: data.workflow.id,
        workflowName: data.workflow.name,
        isDirty: false,
        isBusy: false,
        statusBanner: { kind: 'success', text: `Saved "${data.workflow.name}".` },
      });
      return data.workflow;
    } catch {
      set({
        isBusy: false,
        statusBanner: { kind: 'error', text: 'Network error while saving workflow.' },
      });
      return null;
    }
  },

  importWorkflowJson: async (jsonText) => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<Workflow>;
      const res = await fetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `${parsed.name ?? 'Imported Workflow'}`,
          description: parsed.description,
          nodes: parsed.nodes ?? [],
          edges: parsed.edges ?? [],
        }),
      });
      if (!res.ok) {
        set({ statusBanner: { kind: 'error', text: 'Invalid workflow JSON format.' } });
        return;
      }
      const data = (await res.json()) as { workflow: Workflow };
      await get().fetchWorkflows();
      get().loadWorkflow(data.workflow);
      set({ statusBanner: { kind: 'success', text: `Imported "${data.workflow.name}".` } });
    } catch {
      set({ statusBanner: { kind: 'error', text: 'Failed to parse workflow JSON.' } });
    }
  },

  toggleWorkflowActive: async (wf) => {
    const endpoint = wf.active
      ? `/api/workflows/${wf.id}/deactivate`
      : `/api/workflows/${wf.id}/activate`;
    const res = await fetch(endpoint, { method: 'POST' });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      set({
        statusBanner: {
          kind: 'error',
          text: err.error ?? 'Failed to update workflow active state.',
        },
      });
      return;
    }
    await get().fetchWorkflows();
  },

  validateCurrentWorkflow: async () => {
    let wfId = get().workflowId;
    if (!wfId || get().isDirty) {
      const saved = await get().saveWorkflow();
      if (!saved) return false;
      wfId = saved.id;
    }

    const res = await fetch(`/api/workflows/${wfId}/validate`, { method: 'POST' });
    const data = (await res.json()) as { valid: boolean; errors: ValidationErrorItem[] };

    if (data.valid) {
      set({
        validationErrors: [],
        statusBanner: { kind: 'success', text: 'Workflow is valid and ready to run.' },
      });
      return true;
    }

    set({
      validationErrors: data.errors,
      statusBanner: {
        kind: 'error',
        text: data.errors.map((e) => e.message).join(' | '),
      },
    });
    return false;
  },

  executeCurrentWorkflow: async () => {
    let wfId = get().workflowId;
    if (!wfId || get().isDirty) {
      const saved = await get().saveWorkflow();
      if (!saved) return;
      wfId = saved.id;
    }

    set({
      isBusy: true,
      nodeStatuses: {},
      validationErrors: [],
      statusBanner: { kind: 'info', text: 'Executing workflow...' },
    });

    try {
      const res = await fetch(`/api/workflows/${wfId}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      const data = (await res.json()) as {
        execution?: ExecutionRecord;
        error?: string;
        validation?: { errors: ValidationErrorItem[] };
      };

      if (!res.ok || !data.execution) {
        const msg =
          data.validation?.errors.map((e) => e.message).join(' | ') ??
          data.error ??
          'Execution failed';
        set({
          isBusy: false,
          statusBanner: { kind: 'error', text: msg },
        });
        return;
      }

      const statuses: Record<string, NodeExecutionStatus> = {};
      for (const [id, result] of Object.entries(data.execution.nodeResults)) {
        statuses[id] = result.status;
      }

      set({
        isBusy: false,
        nodeStatuses: statuses,
        statusBanner: {
          kind: data.execution.status === 'completed' ? 'success' : 'error',
          text: `Execution ${data.execution.executionId}: ${data.execution.status}`,
        },
      });
    } catch {
      set({
        isBusy: false,
        statusBanner: { kind: 'error', text: 'Failed to execute workflow.' },
      });
    }
  },

  deleteWorkflowById: async (id) => {
    await fetch(`/api/workflows/${id}`, { method: 'DELETE' });
    if (get().workflowId === id) {
      get().newWorkflow();
    }
    await get().fetchWorkflows();
  },

  applyWsEvent: (event) => {
    if (event.type === 'node.started') {
      set((s) => ({
        nodeStatuses: { ...s.nodeStatuses, [event.nodeId]: 'running' },
      }));
    } else if (event.type === 'node.completed') {
      set((s) => ({
        nodeStatuses: { ...s.nodeStatuses, [event.nodeId]: 'completed' },
      }));
    } else if (event.type === 'node.failed') {
      set((s) => ({
        nodeStatuses: { ...s.nodeStatuses, [event.nodeId]: 'failed' },
      }));
    }
  },
}));
