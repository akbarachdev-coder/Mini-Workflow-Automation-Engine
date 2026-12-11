import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  WorkflowSchema,
  type CreateWorkflowInput,
  type UpdateWorkflowInput,
  type Workflow,
} from '@flowforge/shared';
import { readJsonFile, resolveSafePath, withFileLock, writeJsonAtomic } from './json-store.js';

export class WorkflowRepository {
  private readonly workflowsDir: string;

  constructor(dataDir: string) {
    this.workflowsDir = path.join(dataDir, 'workflows');
  }

  private getFilePath(id: string): string {
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      throw new Error(`Invalid workflow id: ${id}`);
    }
    return resolveSafePath(this.workflowsDir, `${id}.json`);
  }

  async list(): Promise<Workflow[]> {
    await fs.mkdir(this.workflowsDir, { recursive: true });
    const entries = await fs.readdir(this.workflowsDir, { withFileTypes: true });
    const workflows: Workflow[] = [];

    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
      const fullPath = resolveSafePath(this.workflowsDir, entry.name);
      const raw = await readJsonFile<unknown>(fullPath);
      if (!raw) continue;
      const parsed = WorkflowSchema.safeParse(raw);
      if (parsed.success) {
        workflows.push(parsed.data);
      }
    }

    return workflows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getById(id: string): Promise<Workflow | null> {
    const filePath = this.getFilePath(id);
    const raw = await readJsonFile<unknown>(filePath);
    if (!raw) return null;
    return WorkflowSchema.parse(raw);
  }

  async create(input: CreateWorkflowInput): Promise<Workflow> {
    const now = new Date().toISOString();
    const workflow: Workflow = WorkflowSchema.parse({
      id: `wf_${crypto.randomUUID().slice(0, 8)}`,
      name: input.name,
      description: input.description,
      version: 1,
      active: false,
      nodes: input.nodes ?? [],
      edges: input.edges ?? [],
      createdAt: now,
      updatedAt: now,
    });

    await writeJsonAtomic(this.getFilePath(workflow.id), workflow);
    return workflow;
  }

  async update(id: string, input: UpdateWorkflowInput): Promise<Workflow | null> {
    const filePath = this.getFilePath(id);
    const existing = await this.getById(id);
    if (!existing) return null;

    const updated: Workflow = WorkflowSchema.parse({
      ...existing,
      ...input,
      id: existing.id,
      version: existing.version + 1,
      updatedAt: new Date().toISOString(),
    });

    await writeJsonAtomic(filePath, updated, { backup: true });
    return updated;
  }

  async setActive(id: string, active: boolean): Promise<Workflow | null> {
    const filePath = this.getFilePath(id);
    const existing = await this.getById(id);
    if (!existing) return null;

    const updated: Workflow = WorkflowSchema.parse({
      ...existing,
      active,
      updatedAt: new Date().toISOString(),
    });

    await writeJsonAtomic(filePath, updated, { backup: true });
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const filePath = this.getFilePath(id);
    return withFileLock(filePath, async () => {
      try {
        await fs.unlink(filePath);
        return true;
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
          return false;
        }
        throw err;
      }
    });
  }
}
