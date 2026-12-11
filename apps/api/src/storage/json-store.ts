import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const fileLocks = new Map<string, Promise<void>>();

/**
 * Serializes concurrent writes to the same file path using an in-process promise queue.
 */
export async function withFileLock<T>(filePath: string, fn: () => Promise<T>): Promise<T> {
  const resolved = path.resolve(filePath);
  const previous = fileLocks.get(resolved) ?? Promise.resolve();

  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });

  const chained = previous.then(() => current);
  fileLocks.set(resolved, chained);

  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (fileLocks.get(resolved) === chained) {
      fileLocks.delete(resolved);
    }
  }
}

/**
 * Validates that a target path stays inside the expected base directory.
 */
export function resolveSafePath(baseDir: string, ...segments: string[]): string {
  const resolvedBase = path.resolve(baseDir);
  const target = path.resolve(resolvedBase, ...segments);
  if (target !== resolvedBase && !target.startsWith(`${resolvedBase}${path.sep}`)) {
    throw new Error(`Invalid path traversal attempt: ${segments.join('/')}`);
  }
  return target;
}

/**
 * Atomically writes JSON data to disk using a temporary file and rename.
 */
export async function writeJsonAtomic(
  filePath: string,
  data: unknown,
  options?: { backup?: boolean }
): Promise<void> {
  await withFileLock(filePath, async () => {
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });

    if (options?.backup) {
      try {
        await fs.access(filePath);
        await fs.copyFile(filePath, `${filePath}.bak`);
      } catch {
        // File does not exist yet; no backup needed
      }
    }

    const tempPath = `${filePath}.${crypto.randomUUID()}.tmp`;
    const serialized = JSON.stringify(data, null, 2);

    await fs.writeFile(tempPath, serialized, 'utf8');
    await fs.rename(tempPath, filePath);
  });
}

export async function readJsonFile<T>(filePath: string): Promise<T | null> {
  try {
    const content = await fs.readFile(filePath, 'utf8');
    return JSON.parse(content) as T;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw err;
  }
}
