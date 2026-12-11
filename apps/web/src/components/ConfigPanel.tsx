import { Trash2 } from 'lucide-react';
import { useWorkflowStore } from '../store/workflowStore';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';

export function ConfigPanel() {
  const nodes = useWorkflowStore((s) => s.nodes);
  const selectedNodeId = useWorkflowStore((s) => s.selectedNodeId);
  const nodeDefinitions = useWorkflowStore((s) => s.nodeDefinitions);
  const credentialsList = useWorkflowStore((s) => s.credentialsList);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const updateNodeLabel = useWorkflowStore((s) => s.updateNodeLabel);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  if (!selectedNode) {
    return (
      <aside className="flex w-80 shrink-0 flex-col border-l border-border bg-card/70 p-4">
        <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Configuration
        </h2>
        <p className="mt-4 text-sm text-muted-foreground">
          Select a node on the canvas to configure its parameters.
        </p>
      </aside>
    );
  }

  const definition = nodeDefinitions.find((d) => d.type === selectedNode.data.nodeType);

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-border bg-card/70">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div>
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Configuration
          </h2>
          <p className="text-xs text-muted-foreground/80">{selectedNode.data.nodeType}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => deleteNode(selectedNode.id)}
          title="Delete node"
          className="text-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="space-y-1.5">
          <Label>Node Label</Label>
          <Input
            type="text"
            value={selectedNode.data.label}
            onChange={(e) => updateNodeLabel(selectedNode.id, e.target.value)}
          />
        </div>

        {definition?.configSchema.length === 0 && (
          <p className="text-xs text-muted-foreground">
            This node has no additional configuration fields.
          </p>
        )}

        {definition?.configSchema.map((field) => {
          const rawValue = selectedNode.data.config[field.key] ?? field.defaultValue ?? '';
          const strValue = typeof rawValue === 'string' ? rawValue : String(rawValue);

          return (
            <div key={field.key} className="space-y-1.5">
              <Label>
                {field.label}
                {field.required && <span className="ml-1 text-rose-400">*</span>}
              </Label>

              {field.type === 'credential' ? (
                <select
                  value={strValue}
                  onChange={(e) => updateNodeConfig(selectedNode.id, field.key, e.target.value)}
                  className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="">Select credential...</option>
                  {credentialsList.map((cred) => (
                    <option key={cred.credentialId} value={cred.credentialId}>
                      {cred.name} ({cred.type})
                    </option>
                  ))}
                </select>
              ) : field.type === 'select' && field.options ? (
                <select
                  value={strValue}
                  onChange={(e) => updateNodeConfig(selectedNode.id, field.key, e.target.value)}
                  className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {field.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : field.type === 'textarea' || field.type === 'json' ? (
                <Textarea
                  rows={4}
                  value={strValue}
                  placeholder={field.placeholder}
                  onChange={(e) => updateNodeConfig(selectedNode.id, field.key, e.target.value)}
                  className="font-mono"
                />
              ) : field.type === 'number' ? (
                <Input
                  type="number"
                  value={strValue}
                  placeholder={field.placeholder}
                  onChange={(e) =>
                    updateNodeConfig(selectedNode.id, field.key, Number(e.target.value))
                  }
                />
              ) : (
                <Input
                  type="text"
                  value={strValue}
                  placeholder={field.placeholder}
                  onChange={(e) => updateNodeConfig(selectedNode.id, field.key, e.target.value)}
                />
              )}

              {field.description && (
                <p className="text-[11px] text-muted-foreground">{field.description}</p>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
