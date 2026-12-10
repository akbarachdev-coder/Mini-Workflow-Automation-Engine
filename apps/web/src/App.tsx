import { useCallback, useEffect, useRef } from 'react';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type NodeTypes,
} from '@xyflow/react';
import {
  CheckCircle2,
  History,
  Layers,
  Play,
  Save,
  Settings,
  Workflow,
} from 'lucide-react';
import type { NodeDefinition } from '@flowforge/shared';
import { useWorkflowStore, type AppView } from './store/workflowStore';
import { FlowNode } from './components/FlowNode';
import { NodeLibrary } from './components/NodeLibrary';
import { ConfigPanel } from './components/ConfigPanel';

const nodeTypes: NodeTypes = {
  flowNode: FlowNode,
};

function WorkflowCanvas() {
  const reactFlowWrapper = useRef<HTMLDivElement | null>(null);
  const { screenToFlowPosition } = useReactFlow();

  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const onNodesChange = useWorkflowStore((s) => s.onNodesChange);
  const onEdgesChange = useWorkflowStore((s) => s.onEdgesChange);
  const onConnect = useWorkflowStore((s) => s.onConnect);
  const addNodeFromDefinition = useWorkflowStore((s) => s.addNodeFromDefinition);
  const selectNode = useWorkflowStore((s) => s.selectNode);

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const raw = event.dataTransfer.getData('application/flowforge-node');
      if (!raw) return;

      const def = JSON.parse(raw) as NodeDefinition;
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      addNodeFromDefinition(def, position);
    },
    [screenToFlowPosition, addNodeFromDefinition]
  );

  return (
    <div ref={reactFlowWrapper} className="h-full flex-1 bg-slate-950">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onNodeClick={(_, node) => selectNode(node.id)}
        onPaneClick={() => selectNode(null)}
        fitView
        colorMode="dark"
      >
        <Background gap={20} size={1} color="#1e293b" />
        <Controls />
        <MiniMap nodeStrokeWidth={3} zoomable pannable />
      </ReactFlow>
    </div>
  );
}

export function App() {
  const activeView = useWorkflowStore((s) => s.activeView);
  const setActiveView = useWorkflowStore((s) => s.setActiveView);
  const workflowName = useWorkflowStore((s) => s.workflowName);
  const setWorkflowName = useWorkflowStore((s) => s.setWorkflowName);
  const isDirty = useWorkflowStore((s) => s.isDirty);
  const setNodeDefinitions = useWorkflowStore((s) => s.setNodeDefinitions);

  useEffect(() => {
    fetch('/api/nodes')
      .then((res) => res.json())
      .then((data: { nodes?: NodeDefinition[] }) => {
        if (data.nodes) {
          setNodeDefinitions(data.nodes);
        }
      })
      .catch(() => {
        // API might not be running during standalone UI inspection
      });
  }, [setNodeDefinitions]);

  const navItems: { id: AppView; label: string; icon: typeof Workflow }[] = [
    { id: 'editor', label: 'Editor', icon: Workflow },
    { id: 'workflows', label: 'Workflows', icon: Layers },
    { id: 'executions', label: 'Executions', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-slate-100">
      {/* Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900 px-4">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 font-semibold tracking-tight text-indigo-400">
            <Workflow className="h-5 w-5" />
            <span>FlowForge</span>
          </div>

          <nav className="flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-indigo-500/20 text-indigo-300'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {activeView === 'editor' && (
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={workflowName}
              onChange={(e) => setWorkflowName(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
            {isDirty && (
              <span className="text-xs font-medium text-amber-400">Unsaved</span>
            )}
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Validate
            </button>
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
            >
              <Save className="h-3.5 w-3.5 text-sky-400" />
              Save
            </button>
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
            >
              <Play className="h-3.5 w-3.5" />
              Execute
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex min-h-0 flex-1">
        {activeView === 'editor' ? (
          <>
            <NodeLibrary />
            <ReactFlowProvider>
              <WorkflowCanvas />
            </ReactFlowProvider>
            <ConfigPanel />
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-8 text-center">
            <div className="max-w-md rounded-xl border border-slate-800 bg-slate-900/60 p-6">
              <h2 className="text-lg font-semibold capitalize text-slate-200">{activeView}</h2>
              <p className="mt-2 text-sm text-slate-400">
                View {activeView} akan dihubungkan dengan JSON storage dan Execution Engine pada
                tahap berikutnya (Minggu 2–3).
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
