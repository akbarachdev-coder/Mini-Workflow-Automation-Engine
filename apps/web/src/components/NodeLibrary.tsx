import { Plus } from 'lucide-react';
import type { NodeDefinition } from '@flowforge/shared';
import { useWorkflowStore } from '../store/workflowStore';
import { Badge } from './ui/badge';
import { Button } from './ui/button';

export function NodeLibrary() {
  const nodeDefinitions = useWorkflowStore((s) => s.nodeDefinitions);
  const addNodeFromDefinition = useWorkflowStore((s) => s.addNodeFromDefinition);

  const handleDragStart = (event: React.DragEvent, def: NodeDefinition) => {
    event.dataTransfer.setData('application/flowforge-node', JSON.stringify(def));
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-border bg-card/70">
      <div className="border-b border-border px-4 py-3">
        <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Node Library
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground/80">Drag onto canvas or click +</p>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {nodeDefinitions.map((def) => (
          <div
            key={`${def.type}@${def.version}`}
            draggable
            onDragStart={(e) => handleDragStart(e, def)}
            className="group flex cursor-grab items-start justify-between gap-2 rounded-lg border border-border bg-background/60 p-2.5 transition hover:border-primary/60 hover:bg-accent/60 active:cursor-grabbing"
          >
            <div className="min-w-0">
              <div className="text-sm font-medium text-foreground">{def.name}</div>
              <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                {def.description}
              </div>
              <Badge variant="secondary" className="mt-2">
                {def.category}
              </Badge>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => addNodeFromDefinition(def)}
              title={`Add ${def.name}`}
              className="h-7 w-7 shrink-0 text-muted-foreground hover:text-primary"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
    </aside>
  );
}
