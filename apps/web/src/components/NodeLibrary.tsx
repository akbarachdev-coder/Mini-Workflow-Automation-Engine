import { Plus } from 'lucide-react';
import { useWorkflowStore } from '../store/workflowStore';
import type { NodeDefinition } from '@flowforge/shared';

export function NodeLibrary() {
  const nodeDefinitions = useWorkflowStore((s) => s.nodeDefinitions);
  const addNodeFromDefinition = useWorkflowStore((s) => s.addNodeFromDefinition);

  const handleDragStart = (event: React.DragEvent, def: NodeDefinition) => {
    event.dataTransfer.setData('application/flowforge-node', JSON.stringify(def));
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-900/70">
      <div className="border-b border-slate-800 px-4 py-3">
        <h2 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
          Node Library
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">Drag onto canvas or click +</p>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {nodeDefinitions.map((def) => (
          <div
            key={`${def.type}@${def.version}`}
            draggable
            onDragStart={(e) => handleDragStart(e, def)}
            className="group flex cursor-grab items-start justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900 p-2.5 transition hover:border-indigo-500/60 hover:bg-slate-800/80 active:cursor-grabbing"
          >
            <div className="min-w-0">
              <div className="text-sm font-medium text-slate-200">{def.name}</div>
              <div className="mt-0.5 line-clamp-2 text-xs text-slate-400">{def.description}</div>
              <span className="mt-1.5 inline-block rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 uppercase">
                {def.category}
              </span>
            </div>
            <button
              type="button"
              onClick={() => addNodeFromDefinition(def)}
              title={`Add ${def.name}`}
              className="rounded p-1 text-slate-400 transition hover:bg-indigo-500/20 hover:text-indigo-300"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
}
