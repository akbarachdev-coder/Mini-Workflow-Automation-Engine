import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import type { FlowNodeData } from '../store/workflowStore';

const CATEGORY_STYLES: Record<FlowNodeData['category'], string> = {
  trigger: 'border-amber-500/70 bg-amber-500/10 text-amber-300',
  core: 'border-sky-500/70 bg-sky-500/10 text-sky-300',
  logic: 'border-violet-500/70 bg-violet-500/10 text-violet-300',
  data: 'border-emerald-500/70 bg-emerald-500/10 text-emerald-300',
  integration: 'border-cyan-500/70 bg-cyan-500/10 text-cyan-300',
  utility: 'border-slate-500/70 bg-slate-500/10 text-slate-300',
};

export function FlowNode({ data, selected }: NodeProps<Node<FlowNodeData>>) {
  const badgeStyle = CATEGORY_STYLES[data.category] ?? CATEGORY_STYLES.utility;

  return (
    <div
      className={`min-w-48 rounded-xl border bg-slate-900 px-3.5 py-2.5 shadow-lg transition ${
        selected ? 'border-indigo-400 ring-2 ring-indigo-500/30' : 'border-slate-700'
      }`}
    >
      {data.inputs.map((input, idx) => (
        <Handle
          key={input.id}
          id={input.id}
          type="target"
          position={Position.Left}
          style={{ top: `${((idx + 1) / (data.inputs.length + 1)) * 100}%` }}
          className="!h-3 !w-3 !border-2 !border-slate-900 !bg-slate-400"
        />
      ))}

      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-100">{data.label}</span>
        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${badgeStyle}`}>
          {data.category}
        </span>
      </div>
      <div className="mt-1 text-xs text-slate-400">{data.nodeType}</div>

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
            className={`!h-3 !w-3 !border-2 !border-slate-900 ${
              output.id === 'true'
                ? '!bg-emerald-400'
                : output.id === 'false'
                  ? '!bg-rose-400'
                  : '!bg-indigo-400'
            }`}
          />
        );
      })}
    </div>
  );
}
