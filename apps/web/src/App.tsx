import { useCallback, useEffect, useRef, useState } from 'react';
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
  Download,
  Eye,
  History,
  KeyRound,
  Layers,
  Moon,
  Play,
  Plus,
  Power,
  Save,
  Settings,
  Sun,
  Trash2,
  Upload,
  Workflow as WorkflowIcon,
  X,
} from 'lucide-react';
import type { CredentialType, ExecutionRecord, NodeDefinition, WsEvent } from '@flowforge/shared';
import { useWorkflowStore, type AppView } from './store/workflowStore';
import { FlowNode } from './components/FlowNode';
import { NodeLibrary } from './components/NodeLibrary';
import { ConfigPanel } from './components/ConfigPanel';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Dialog } from './components/ui/dialog';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';

const nodeTypes: NodeTypes = {
  flowNode: FlowNode,
};

function WorkflowCanvas({ theme }: { theme: 'dark' | 'light' }) {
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
    <div ref={reactFlowWrapper} className="h-full flex-1 bg-background">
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
        colorMode={theme}
      >
        <Background gap={20} size={1} color={theme === 'dark' ? '#27272a' : '#e2e8f0'} />
        <Controls />
        <MiniMap nodeStrokeWidth={3} zoomable pannable />
      </ReactFlow>
    </div>
  );
}

export function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('flowforge-theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [selectedExecution, setSelectedExecution] = useState<ExecutionRecord | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('flowforge-theme', theme);
  }, [theme]);
  const [credName, setCredName] = useState('');
  const [credType, setCredType] = useState<CredentialType>('telegram');
  const [credToken, setCredToken] = useState('');

  const activeView = useWorkflowStore((s) => s.activeView);
  const setActiveView = useWorkflowStore((s) => s.setActiveView);
  const workflowName = useWorkflowStore((s) => s.workflowName);
  const setWorkflowName = useWorkflowStore((s) => s.setWorkflowName);
  const isDirty = useWorkflowStore((s) => s.isDirty);
  const isBusy = useWorkflowStore((s) => s.isBusy);
  const statusBanner = useWorkflowStore((s) => s.statusBanner);
  const clearBanner = useWorkflowStore((s) => s.clearBanner);
  const setNodeDefinitions = useWorkflowStore((s) => s.setNodeDefinitions);
  const saveWorkflow = useWorkflowStore((s) => s.saveWorkflow);
  const validateCurrentWorkflow = useWorkflowStore((s) => s.validateCurrentWorkflow);
  const executeCurrentWorkflow = useWorkflowStore((s) => s.executeCurrentWorkflow);
  const fetchWorkflows = useWorkflowStore((s) => s.fetchWorkflows);
  const fetchExecutions = useWorkflowStore((s) => s.fetchExecutions);
  const fetchCredentials = useWorkflowStore((s) => s.fetchCredentials);
  const createCredential = useWorkflowStore((s) => s.createCredential);
  const deleteCredentialById = useWorkflowStore((s) => s.deleteCredentialById);
  const workflowsList = useWorkflowStore((s) => s.workflowsList);
  const executionsList = useWorkflowStore((s) => s.executionsList);
  const credentialsList = useWorkflowStore((s) => s.credentialsList);
  const loadWorkflow = useWorkflowStore((s) => s.loadWorkflow);
  const newWorkflow = useWorkflowStore((s) => s.newWorkflow);
  const deleteWorkflowById = useWorkflowStore((s) => s.deleteWorkflowById);
  const toggleWorkflowActive = useWorkflowStore((s) => s.toggleWorkflowActive);
  const importWorkflowJson = useWorkflowStore((s) => s.importWorkflowJson);
  const applyWsEvent = useWorkflowStore((s) => s.applyWsEvent);

  useEffect(() => {
    fetch('/api/nodes')
      .then((res) => res.json())
      .then((data: { nodes?: NodeDefinition[] }) => {
        if (data.nodes) setNodeDefinitions(data.nodes);
      })
      .catch(() => {});

    void fetchCredentials();

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    ws.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data) as WsEvent | { type: string };
        if (
          parsed.type === 'execution.started' ||
          parsed.type === 'node.started' ||
          parsed.type === 'node.completed' ||
          parsed.type === 'node.failed' ||
          parsed.type === 'execution.completed'
        ) {
          applyWsEvent(parsed as WsEvent);
        }
      } catch {
        // ignore non-JSON messages
      }
    };

    return () => {
      ws.close();
    };
  }, [setNodeDefinitions, fetchCredentials, applyWsEvent]);

  useEffect(() => {
    if (activeView === 'workflows') {
      void fetchWorkflows();
    } else if (activeView === 'executions') {
      void fetchExecutions();
    } else if (activeView === 'settings') {
      void fetchCredentials();
    }
  }, [activeView, fetchWorkflows, fetchExecutions, fetchCredentials]);

  const handleExportWorkflow = async () => {
    const saved = await saveWorkflow();
    if (!saved) return;
    const blob = new Blob([JSON.stringify(saved, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${saved.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credName.trim() || !credToken.trim()) return;
    const ok = await createCredential(credName.trim(), credType, { botToken: credToken.trim() });
    if (ok) {
      setCredName('');
      setCredToken('');
    }
  };

  const navItems: { id: AppView; label: string; icon: typeof WorkflowIcon }[] = [
    { id: 'editor', label: 'Editor', icon: WorkflowIcon },
    { id: 'workflows', label: 'Workflows', icon: Layers },
    { id: 'executions', label: 'Executions', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      {/* Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card px-4">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 font-semibold tracking-tight text-primary">
            <WorkflowIcon className="h-5 w-5" />
            <span>FlowForge</span>
          </div>

          <nav className="flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <Button
                  key={item.id}
                  type="button"
                  variant={active ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setActiveView(item.id)}
                  className={active ? 'text-primary' : 'text-muted-foreground'}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </Button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {activeView === 'editor' && (
            <>
              <Input
                type="text"
                value={workflowName}
                onChange={(e) => setWorkflowName(e.target.value)}
                className="w-48"
              />
              {isDirty && <Badge variant="warning">Unsaved</Badge>}
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={() => void handleExportWorkflow()}
                title="Export workflow JSON"
              >
                <Download className="h-3.5 w-3.5" />
                Export
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={() => void validateCurrentWorkflow()}
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                Validate
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={isBusy}
                onClick={() => void saveWorkflow()}
              >
                <Save className="h-3.5 w-3.5 text-sky-500" />
                Save
              </Button>
              <Button
                type="button"
                disabled={isBusy}
                onClick={() => void executeCurrentWorkflow()}
              >
                <Play className="h-3.5 w-3.5" />
                Execute
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
          </Button>
        </div>
      </header>

      {statusBanner && (
        <div
          className={`flex items-center justify-between border-b border-border px-4 py-2 text-xs font-medium ${
            statusBanner.kind === 'error'
              ? 'bg-rose-500/15 text-rose-300'
              : statusBanner.kind === 'success'
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-sky-500/15 text-sky-300'
          }`}
        >
          <span>{statusBanner.text}</span>
          <button type="button" onClick={clearBanner} className="opacity-70 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex min-h-0 flex-1">
        {activeView === 'editor' ? (
          <>
            <NodeLibrary />
            <ReactFlowProvider>
              <WorkflowCanvas theme={theme} />
            </ReactFlowProvider>
            <ConfigPanel />
          </>
        ) : activeView === 'workflows' ? (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="mx-auto max-w-4xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-lg font-semibold">Saved Workflows</h1>
                  <p className="text-xs text-muted-foreground">
                    Stored locally as atomic JSON files in data/workflows/
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      void file.text().then((txt) => importWorkflowJson(txt));
                      e.target.value = '';
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import JSON
                  </Button>
                  <Button type="button" onClick={newWorkflow}>
                    <Plus className="h-3.5 w-3.5" />
                    New Workflow
                  </Button>
                </div>
              </div>

              {workflowsList.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center text-sm text-muted-foreground">
                    No saved workflows yet. Create one in the Editor!
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-2">
                  {workflowsList.map((wf) => (
                    <Card key={wf.id} className="flex items-center justify-between px-4 py-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{wf.name}</span>
                          <Badge variant={wf.active ? 'success' : 'outline'}>
                            {wf.active ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {wf.id} · {wf.nodes.length} nodes · Updated{' '}
                          {new Date(wf.updatedAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant={wf.active ? 'secondary' : 'outline'}
                          size="sm"
                          onClick={() => void toggleWorkflowActive(wf)}
                        >
                          <Power className="h-3.5 w-3.5" />
                          {wf.active ? 'Deactivate' : 'Activate'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => loadWorkflow(wf)}
                        >
                          Open
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => void deleteWorkflowById(wf.id)}
                          className="text-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : activeView === 'executions' ? (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="mx-auto max-w-4xl space-y-4">
              <div>
                <h1 className="text-lg font-semibold">Execution History</h1>
                <p className="text-xs text-muted-foreground">
                  Inspect node outputs, branch paths, and sanitized logs.
                </p>
              </div>
              {executionsList.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center text-sm text-muted-foreground">
                    No executions recorded yet.
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-2">
                  {executionsList.map((ex) => (
                    <Card key={ex.executionId} className="flex items-center justify-between px-4 py-3">
                      <div>
                        <div className="font-mono text-sm">{ex.executionId}</div>
                        <div className="text-xs text-muted-foreground">
                          Workflow: {ex.workflowId} · Trigger: {ex.triggerType} ·{' '}
                          {new Date(ex.startedAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            ex.status === 'completed'
                              ? 'success'
                              : ex.status === 'failed'
                                ? 'destructive'
                                : 'warning'
                          }
                        >
                          {ex.status}
                        </Badge>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedExecution(ex)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="mx-auto max-w-3xl space-y-6">
              <div>
                <h1 className="text-lg font-semibold">Settings & Credentials</h1>
                <p className="text-xs text-muted-foreground">
                  Credentials are encrypted at rest with AES-256-GCM in data/credentials/.
                </p>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-primary" />
                    Add Encrypted Credential
                  </CardTitle>
                  <CardDescription>
                    Store Telegram bot tokens or API bearer tokens securely outside workflow JSON.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateCredential} className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label>Name</Label>
                      <Input
                        placeholder="My Telegram Bot"
                        value={credName}
                        onChange={(e) => setCredName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Type</Label>
                      <select
                        value={credType}
                        onChange={(e) => setCredType(e.target.value as CredentialType)}
                        className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground"
                      >
                        <option value="telegram">Telegram Bot</option>
                        <option value="http-bearer">HTTP Bearer</option>
                        <option value="custom">Custom</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Secret / Bot Token</Label>
                      <Input
                        type="password"
                        placeholder="123456:ABC-DEF..."
                        value={credToken}
                        onChange={(e) => setCredToken(e.target.value)}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Button type="submit">Save Credential</Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <div className="space-y-2">
                {credentialsList.map((cred) => (
                  <Card
                    key={cred.credentialId}
                    className="flex items-center justify-between px-4 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{cred.name}</span>
                        <Badge variant="secondary">{cred.type}</Badge>
                      </div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {cred.credentialId}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => void deleteCredentialById(cred.credentialId)}
                      className="text-rose-400 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      <Dialog
        open={selectedExecution !== null}
        onOpenChange={(open) => !open && setSelectedExecution(null)}
        title={selectedExecution ? `Execution ${selectedExecution.executionId}` : ''}
        description={
          selectedExecution
            ? `Workflow: ${selectedExecution.workflowId} · Status: ${selectedExecution.status}`
            : undefined
        }
      >
        {selectedExecution && (
          <div className="space-y-4">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                Node Results
              </h3>
              <div className="space-y-2">
                {Object.values(selectedExecution.nodeResults).map((nr) => (
                  <div key={nr.nodeId} className="rounded-lg border border-border bg-background p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-medium">{nr.nodeId}</span>
                      <Badge
                        variant={
                          nr.status === 'completed'
                            ? 'success'
                            : nr.status === 'failed'
                              ? 'destructive'
                              : 'outline'
                        }
                      >
                        {nr.status}
                      </Badge>
                    </div>
                    {nr.error && <p className="mt-1.5 text-xs text-rose-400">{nr.error}</p>}
                    {nr.output !== undefined && (
                      <pre className="mt-2 max-h-40 overflow-auto rounded bg-card p-2 font-mono text-[11px] text-muted-foreground">
                        {JSON.stringify(nr.output, null, 2)}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {selectedExecution.logs.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                  Logs
                </h3>
                <div className="space-y-1 rounded-lg border border-border bg-background p-3 font-mono text-[11px]">
                  {selectedExecution.logs.map((log, i) => (
                    <div key={i} className="text-muted-foreground">
                      <span className="text-foreground/60">[{log.level}]</span>{' '}
                      {log.nodeId ? `(${log.nodeId}) ` : ''}
                      {log.message}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
