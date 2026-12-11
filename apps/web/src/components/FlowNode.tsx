import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { useWorkflowStore, type FlowNodeData } from '../store/workflowStore';

const CATEGORY_STYLES: Record<FlowNodeData['category'], string> = {
  trigger: 'border-amber-500/50 bg-amber-500/15 text-amber-600 dark:text-amber-300',
  core: 'border-sky-500/50 bg-sky-500/15 text-sky-600 dark:text-sky-300',
  logic: 'border-violet-500/50 bg-violet-500/15 text-violet-600 dark:text-violet-300',
  data: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  integration: 'border-cyan-500/50 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300',
  utility: 'border-slate-500/50 bg-slate-500/15 text-slate-600 dark:text-slate-300',
};

const STATUS_RING: Record<string, string> = {
  running: 'border-amber-400 ring-2 ring-amber-400/30',
  completed: 'border-emerald-500 ring-2 ring-emerald-500/25',
  failed: 'border-rose-500 ring-2 ring-rose-500/30',
  skipped: 'opacity-50 border-border',
};

export function FlowNode({ id, data, selected }: NodeProps<Node<FlowNodeData>>) {
  const badgeStyle = CATEGORY_STYLES[data.category] ?? CATEGORY_STYLES.utility;
  const status = useWorkflowStore((s) => s.nodeStatuses[id]);
  const statusClass = status ? STATUS_RING[status] ?? '' : '';

  return (
    <div
      className={`min-w-48 rounded-xl border bg-card px-3.5 py-2.5 text-card-foreground shadow-md transition ${
        statusClass || (selected ? 'border-primary ring-2 ring-primary/30' : 'border-border')
      }`}
    >
      {data.inputs.map((input, idx) => (
        <Handle
          key={input.id}
          id={input.id}
          type="target"
          position={Position.Left}
          style={{ top: `${((idx + 1) / (data.inputs.length + 1)) * 100}%` }}
          className="!h-3 !w-3 !border-2 !border-card !bg-muted-foreground"
        />
      ))}

      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{data.label}</span>
        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${badgeStyle}`}>
          {data.category}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
        <span>{data.nodeType}</span>
        {status && (
          <span
            className={`text-[10px] font-semibold uppercase ${
              status === 'completed'
                ? 'text-emerald-500 dark:text-emerald-400'
                : status === 'failed'
                  ? 'text-rose-500 dark:text-rose-400'
                  : status === 'running'
                    ? 'text-amber-500 dark:text-amber-300'
                    : 'text-muted-foreground'
            }`}
          >
            {status}
          </span>
        )}
      </div>

      {data.outputs.map((output, idx) => {
        const topPct = ((idx + 1) / (data.outputs.length + 1)) * 100;
        return (
          <Handle
            key={output.id}
            id={output.id}
            type="source"
            position={Position.Right}
            style={{ top: `${topPct}%` }}
            title={output.label}
            className={`!h-3 !w-3 !border-2 !border-card ${
              output.id === 'true'
                ? '!bg-emerald-500'
                : output.id === 'false'
                  ? '!bg-rose-500'
                  : '!bg-primary'
            }`}
          />
        );
      })}
    </div>
  );
}
