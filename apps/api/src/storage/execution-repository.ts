import fs from 'node:fs/promises';
import path from 'node:path';
import { ExecutionRecordSchema, type ExecutionRecord } from '@flowforge/shared';
import { readJsonFile, resolveSafePath, writeJsonAtomic } from './json-store.js';

export class ExecutionRepository {
  private readonly executionsDir: string;

  constructor(dataDir: string) {
    this.executionsDir = path.join(dataDir, 'executions');
  }

  private getYearDir(startedAt: string): string {
    const year = new Date(startedAt).getUTCFullYear().toString();
    return resolveSafePath(this.executionsDir, year);
  }

  private getFilePath(executionId: string, startedAt: string): string {
    if (!/^[a-zA-Z0-9_-]+$/.test(executionId)) {
      throw new Error(`Invalid execution id: ${executionId}`);
    }
    return resolveSafePath(this.getYearDir(startedAt), `${executionId}.json`);
  }

  async save(record: ExecutionRecord): Promise<void> {
    const validated = ExecutionRecordSchema.parse(record);
    const filePath = this.getFilePath(validated.executionId, validated.startedAt);
    await writeJsonAtomic(filePath, validated);
  }

  async getById(executionId: string): Promise<ExecutionRecord | null> {
    if (!/^[a-zA-Z0-9_-]+$/.test(executionId)) {
      throw new Error(`Invalid execution id: ${executionId}`);
    }
    await fs.mkdir(this.executionsDir, { recursive: true });
    const years = await fs.readdir(this.executionsDir, { withFileTypes: true });

    for (const yearEntry of years) {
      if (!yearEntry.isDirectory()) continue;
      const candidate = resolveSafePath(this.executionsDir, yearEntry.name, `${executionId}.json`);
      const raw = await readJsonFile<unknown>(candidate);
      if (raw) {
        return ExecutionRecordSchema.parse(raw);
      }
    }
    return null;
  }

  async list(limit = 50): Promise<ExecutionRecord[]> {
    await fs.mkdir(this.executionsDir, { recursive: true });
    const years = await fs.readdir(this.executionsDir, { withFileTypes: true });
    const records: ExecutionRecord[] = [];

    for (const yearEntry of years) {
      if (!yearEntry.isDirectory()) continue;
      const yearDir = resolveSafePath(this.executionsDir, yearEntry.name);
      const files = await fs.readdir(yearDir, { withFileTypes: true });

      for (const file of files) {
        if (!file.isFile() || !file.name.endsWith('.json')) continue;
        const raw = await readJsonFile<unknown>(resolveSafePath(yearDir, file.name));
        if (!raw) continue;
        const parsed = ExecutionRecordSchema.safeParse(raw);
        if (parsed.success) {
          records.push(parsed.data);
        }
      }
    }

    return records
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, limit);
  }
}
