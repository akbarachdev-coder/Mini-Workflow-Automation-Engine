import { Trash2 } from 'lucide-react';
import { useWorkflowStore } from '../store/workflowStore';

export function ConfigPanel() {
  const nodes = useWorkflowStore((s) => s.nodes);
  const selectedNodeId = useWorkflowStore((s) => s.selectedNodeId);
  const nodeDefinitions = useWorkflowStore((s) => s.nodeDefinitions);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const updateNodeLabel = useWorkflowStore((s) => s.updateNodeLabel);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  if (!selectedNode) {
    return (
      <aside className="flex w-80 shrink-0 flex-col border-l border-slate-800 bg-slate-900/70 p-4">
        <h2 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
          Configuration
        </h2>
        <p className="mt-4 text-sm text-slate-500">
          Select a node on the canvas to configure its parameters.
        </p>
      </aside>
    );
  }

  const definition = nodeDefinitions.find((d) => d.type === selectedNode.data.nodeType);

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-slate-800 bg-slate-900/70">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div>
          <h2 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            Configuration
          </h2>
          <p className="text-xs text-slate-500">{selectedNode.data.nodeType}</p>
        </div>
        <button
          type="button"
          onClick={() => deleteNode(selectedNode.id)}
          title="Delete node"
          className="rounded p-1.5 text-rose-400 transition hover:bg-rose-500/15"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">Node Label</label>
          <input
            type="text"
            value={selectedNode.data.label}
            onChange={(e) => updateNodeLabel(selectedNode.id, e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {definition?.configSchema.length === 0 && (
          <p className="text-xs text-slate-500">This node has no additional configuration fields.</p>
        )}

        {definition?.configSchema.map((field) => {
          const rawValue = selectedNode.data.config[field.key] ?? field.defaultValue ?? '';
          const strValue = typeof rawValue === 'string' ? rawValue : String(rawValue);

          return (
            <div key={field.key}>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                {field.label}
                {field.required && <span className="ml-1 text-rose-400">*</span>}
              </label>

              {field.type === 'select' && field.options ? (
                <select
                  value={strValue}
                  onChange={(e) => updateNodeConfig(selectedNode.id, field.key, e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  {field.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : field.type === 'textarea' || field.type === 'json' ? (
                <textarea
                  rows={4}
                  value={strValue}
                  placeholder={field.placeholder}
                  onChange={(e) => updateNodeConfig(selectedNode.id, field.key, e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              ) : field.type === 'number' ? (
                <input
                  type="number"
                  value={strValue}
                  placeholder={field.placeholder}
                  onChange={(e) =>
                    updateNodeConfig(selectedNode.id, field.key, Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              ) : (
                <input
                  type="text"
                  value={strValue}
                  placeholder={field.placeholder}
                  onChange={(e) => updateNodeConfig(selectedNode.id, field.key, e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              )}

              {field.description && (
                <p className="mt-1 text-[11px] text-slate-500">{field.description}</p>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
