import cron, { type ScheduledTask } from 'node-cron';
import type { Workflow, WsEvent } from '@flowforge/shared';
import type { ExecutionEngine } from '../engine/execution-engine.js';
import type { WorkflowRepository } from '../storage/workflow-repository.js';

export class SchedulerService {
  private readonly tasks = new Map<string, ScheduledTask>();
  private readonly runningWorkflows = new Set<string>();

  constructor(
    private readonly workflowRepo: WorkflowRepository,
    private readonly engine: ExecutionEngine,
    private readonly onEvent?: (event: WsEvent) => void
  ) {}

  async restoreActiveSchedules(): Promise<void> {
    const workflows = await this.workflowRepo.list();
    for (const wf of workflows) {
      if (wf.active) {
        this.scheduleWorkflow(wf);
      }
    }
  }

  scheduleWorkflow(workflow: Workflow): void {
    this.unscheduleWorkflow(workflow.id);
    if (!workflow.active) return;

    const scheduleNode = workflow.nodes.find((n) => n.type === 'schedule-trigger');
    if (!scheduleNode) return;

    const expression = String(scheduleNode.config['cron'] ?? '');
    if (!cron.validate(expression)) {
      throw new Error(`Invalid cron expression "${expression}" on workflow "${workflow.id}".`);
    }

    const task = cron.schedule(expression, async () => {
      if (this.runningWorkflows.has(workflow.id)) {
        return; // Prevent overlapping runs for the same workflow
      }
      this.runningWorkflows.add(workflow.id);
      try {
        const latest = await this.workflowRepo.getById(workflow.id);
        if (!latest || !latest.active) return;
        await this.engine.execute(latest, {
          triggerType: 'schedule',
          onEvent: this.onEvent,
        });
      } finally {
        this.runningWorkflows.delete(workflow.id);
      }
    });

    this.tasks.set(workflow.id, task);
  }

  unscheduleWorkflow(workflowId: string): void {
    const existing = this.tasks.get(workflowId);
    if (existing) {
      existing.stop();
      this.tasks.delete(workflowId);
    }
  }

  stopAll(): void {
    for (const task of this.tasks.values()) {
      task.stop();
    }
    this.tasks.clear();
  }
}
