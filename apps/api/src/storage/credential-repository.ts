import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  CredentialSummarySchema,
  type CreateCredentialInput,
  type CredentialSummary,
} from '@flowforge/shared';
import { readJsonFile, resolveSafePath, withFileLock, writeJsonAtomic } from './json-store.js';

interface StoredCredentialRecord extends CredentialSummary {
  iv: string;
  authTag: string;
  ciphertext: string;
}

export class CredentialRepository {
  private readonly credentialsDir: string;
  private readonly key: Buffer;

  constructor(dataDir: string, encryptionKeyHex?: string) {
    this.credentialsDir = path.join(dataDir, 'credentials');
    const hex = encryptionKeyHex ?? process.env['FLOWFORGE_ENCRYPTION_KEY'];
    if (hex && /^[0-9a-fA-F]{64}$/.test(hex)) {
      this.key = Buffer.from(hex, 'hex');
    } else {
      // Deterministic dev fallback derived via SHA-256 when env key is not set; prod should always set FLOWFORGE_ENCRYPTION_KEY
      this.key = crypto.createHash('sha256').update('flowforge-dev-only-key').digest();
    }
  }

  private getFilePath(credentialId: string): string {
    if (!/^[a-zA-Z0-9_-]+$/.test(credentialId)) {
      throw new Error(`Invalid credential id: ${credentialId}`);
    }
    return resolveSafePath(this.credentialsDir, `${credentialId}.json`);
  }

  private encrypt(payload: Record<string, string>): {
    iv: string;
    authTag: string;
    ciphertext: string;
  } {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.key, iv);
    const plaintext = JSON.stringify(payload);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return {
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
      ciphertext: encrypted.toString('hex'),
    };
  }

  private decrypt(record: StoredCredentialRecord): Record<string, string> {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      this.key,
      Buffer.from(record.iv, 'hex')
    );
    decipher.setAuthTag(Buffer.from(record.authTag, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(record.ciphertext, 'hex')),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString('utf8')) as Record<string, string>;
  }

  async list(): Promise<CredentialSummary[]> {
    await fs.mkdir(this.credentialsDir, { recursive: true });
    const entries = await fs.readdir(this.credentialsDir, { withFileTypes: true });
    const summaries: CredentialSummary[] = [];

    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
      const raw = await readJsonFile<StoredCredentialRecord>(
        resolveSafePath(this.credentialsDir, entry.name)
      );
      if (!raw) continue;
      const parsed = CredentialSummarySchema.safeParse(raw);
      if (parsed.success) {
        summaries.push(parsed.data);
      }
    }

    return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async create(input: CreateCredentialInput): Promise<CredentialSummary> {
    const now = new Date().toISOString();
    const credentialId = `cred_${crypto.randomUUID().slice(0, 8)}`;
    const encrypted = this.encrypt(input.data);

    const record: StoredCredentialRecord = {
      credentialId,
      name: input.name,
      type: input.type,
      createdAt: now,
      updatedAt: now,
      ...encrypted,
    };

    const filePath = this.getFilePath(credentialId);
    await writeJsonAtomic(filePath, record);
    try {
      await fs.chmod(filePath, 0o600);
    } catch {
      // chmod may be a no-op on Windows
    }

    return CredentialSummarySchema.parse(record);
  }

  async getDecrypted(credentialId: string): Promise<Record<string, string> | null> {
    const filePath = this.getFilePath(credentialId);
    const raw = await readJsonFile<StoredCredentialRecord>(filePath);
    if (!raw) return null;
    return this.decrypt(raw);
  }

  async delete(credentialId: string): Promise<boolean> {
    const filePath = this.getFilePath(credentialId);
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
