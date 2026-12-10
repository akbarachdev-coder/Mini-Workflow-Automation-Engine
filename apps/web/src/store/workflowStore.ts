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
import type { NodeDefinition } from '@flowforge/shared';

export interface FlowNodeData extends Record<string, unknown> {
  nodeType: string;
  label: string;
  category: NodeDefinition['category'];
  inputs: NodeDefinition['inputs'];
  outputs: NodeDefinition['outputs'];
  config: Record<string, unknown>;
}

export type AppView = 'editor' | 'workflows' | 'executions' | 'settings';

interface WorkflowState {
  activeView: AppView;
  workflowId: string;
  workflowName: string;
  isDirty: boolean;
  nodes: Node<FlowNodeData>[];
  edges: Edge[];
  selectedNodeId: string | null;
  nodeDefinitions: NodeDefinition[];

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
  markSaved: () => void;
}

export const useWorkflowStore = create<WorkflowState>((set, get) => ({
  activeView: 'editor',
  workflowId: 'draft-1',
  workflowName: 'Untitled Workflow',
  isDirty: false,
  nodes: [],
  edges: [],
  selectedNodeId: null,
  nodeDefinitions: [],

  setActiveView: (activeView) => set({ activeView }),

  setWorkflowName: (workflowName) => set({ workflowName, isDirty: true }),

  setNodeDefinitions: (nodeDefinitions) => set({ nodeDefinitions }),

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

  markSaved: () => set({ isDirty: false }),
}));
