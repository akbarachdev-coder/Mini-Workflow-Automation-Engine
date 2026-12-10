import path from 'node:path';

export interface AppConfig {
  port: number;
  host: string;
  logLevel: string;
  corsOrigin: string;
  dataDir: string;
  authToken?: string;
}

export function loadConfig(): AppConfig {
  const dataDirEnv = process.env['DATA_DIR'] ?? './data';
  return {
    port: Number(process.env['PORT'] ?? 3001),
    host: process.env['HOST'] ?? '127.0.0.1',
    logLevel: process.env['LOG_LEVEL'] ?? 'info',
    corsOrigin: process.env['CORS_ORIGIN'] ?? 'http://localhost:5173',
    dataDir: path.resolve(process.cwd(), dataDirEnv),
    authToken: process.env['FLOWFORGE_AUTH_TOKEN'] || undefined,
  };
}
