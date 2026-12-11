# FlowForge

**FlowForge** adalah platform otomasi workflow visual (*local-first*) yang terinspirasi dari n8n, dibangun dengan **TypeScript end-to-end** dari frontend hingga backend, dan menggunakan **penyimpanan berbasis file JSON** tanpa database.

---

## Fitur Utama

- **Visual Workflow Editor**: Canvas *drag-and-drop* berbasis React Flow (`@xyflow/react`) dengan custom node, koneksi antar-handle (`main`, `true`, `false`), serta tema **Dark / Light** dengan UI berbasis **shadcn/ui**.
- **Schema-Driven Configuration**: Panel konfigurasi node dihasilkan otomatis dari `configSchema` masing-masing node.
- **Workflow Validator & Graph Resolver**: Validasi tipe node, konfigurasi wajib, koneksi edge, deteksi *circular dependency* (cycle), dan *topological sorting*.
- **Execution Engine**: Eksekusi sekuensial dengan *conditional branching* (`IF Condition`), interpolasi template (`{{prev.*}}`, `{{nodes.*}}`, `{{vars.*}}`), timeout per node/eksekusi, dan *cancellation*.
- **Real-Time Monitoring**: Pembaruan status eksekusi node secara langsung melalui WebSocket (`/ws`) serta *Execution Detail Dialog* untuk memeriksa output dan log.
- **No-Database JSON Storage**: Persistensi di filesystem (`data/workflows/`, `data/executions/`, `data/credentials/`) dengan *atomic write* (temp file + rename) dan *in-process file lock*.
- **Triggers & Scheduling**: Mendukung **Manual Trigger**, **Schedule Trigger** (`node-cron` dengan pemulihan otomatis saat restart), dan **Webhook Trigger** (`ALL /webhooks/:path`).
- **Keamanan Dasar**:
  - Enkripsi credential menggunakan **AES-256-GCM** (`data/credentials/`).
  - Proteksi **SSRF** pada node `HTTP Request` (blokir `localhost`, private IP, DNS lookup check, dan validasi redirect).
  - Sanitasi otomatis token/secret pada log dan output eksekusi.
  - Opsional Bearer token (`FLOWFORGE_AUTH_TOKEN`) untuk deployment di VPS.

---

## Arsitektur & Teknologi

| Lapisan | Teknologi |
| --- | --- |
| Monorepo | `pnpm` workspace |
| Shared Contracts | TypeScript + Zod (`@flowforge/shared`) |
| Frontend | React 19 + Vite + TypeScript + Zustand + Tailwind CSS v4 + shadcn/ui + `@xyflow/react` |
| Backend | Node.js + Fastify + `@fastify/websocket` + `node-cron` + Pino |
| Persistence | Local filesystem JSON (tanpa database) |
| Testing | Vitest |
| Deployment | Docker + Docker Compose + Nginx |

### Struktur Direktori

```text
├── apps/
│   ├── api/            # Fastify API, Execution Engine, Scheduler, JSON Storage
│   └── web/            # React + Vite + React Flow + shadcn/ui
├── packages/
│   └── shared/         # Zod schemas & shared TypeScript types
├── examples/           # Contoh workflow JSON siap pakai untuk pengujian
├── data/               # Direktori penyimpanan runtime (workflows, executions, credentials)
├── Dockerfile
├── docker-compose.yml
└── nginx.conf
```

---

## Daftar Node MVP

| Node | Kategori | Deskripsi |
| --- | --- | --- |
| **Manual Trigger** | `trigger` | Memulai workflow secara manual melalui tombol Execute. |
| **Schedule Trigger** | `trigger` | Menjalankan workflow aktif sesuai ekspresi cron. |
| **Webhook Trigger** | `trigger` | Memicu workflow aktif saat endpoint `/webhooks/:path` menerima HTTP request. |
| **HTTP Request** | `integration` | Mengirim HTTP request (`GET`, `POST`, `PUT`, `DELETE`) dengan proteksi SSRF. |
| **IF Condition** | `logic` | Mengevaluasi kondisi (`equals`, `notEquals`, `contains`, `gt`, `lt`) ke cabang `true` / `false`. |
| **Set Variables** | `data` | Menyimpan atau memperbarui variabel di execution context. |
| **JSON Transform** | `data` | Memetakan data JSON menggunakan interpolasi template. |
| **Telegram** | `integration` | Mengirim pesan Telegram menggunakan credential terenkripsi. |
| **Delay** | `utility` | Menunda eksekusi sesuai durasi (ms) dengan dukungan cancellation. |

---

## Memulai (Local Development)

### Prasyarat
- **Node.js** `>= 22`
- **pnpm** `>= 10`

### Instalasi & Konfigurasi

```powershell
pnpm install
```

Salin `.env.example` menjadi `.env` (opsional untuk development lokal):

```powershell
Copy-Item .env.example .env
```

### Menjalankan Aplikasi

```powershell
pnpm dev
```

- **Frontend (Vite)**: `http://localhost:5173`
- **Backend (Fastify)**: `http://127.0.0.1:3001`

### Build, Typecheck & Test

```powershell
pnpm build
pnpm typecheck
pnpm test
```

---

## Menguji dengan Contoh JSON Siap Pakai

Tersedia 3 file contoh di folder [examples/](file:///c:/Users/User/OneDrive/Documents/Mini-Workflow-Automation-Engine/examples):

1. [01-http-if-branching.json](file:///c:/Users/User/OneDrive/Documents/Mini-Workflow-Automation-Engine/examples/01-http-if-branching.json) — `Manual Trigger` → `HTTP Request` → `IF Condition` → `JSON Transform` / `Set Variables`.
2. [02-schedule-delay-transform.json](file:///c:/Users/User/OneDrive/Documents/Mini-Workflow-Automation-Engine/examples/02-schedule-delay-transform.json) — `Schedule Trigger` → `Set Variables` → `Delay` → `JSON Transform`.
3. [03-webhook-telegram-alert.json](file:///c:/Users/User/OneDrive/Documents/Mini-Workflow-Automation-Engine/examples/03-webhook-telegram-alert.json) — `Webhook Trigger` → `IF Condition` → `Telegram`.

Buka tab **Workflows** → klik **Import JSON** → pilih file dari `examples/` → klik **Validate** dan **Execute**.

---

## Ringkasan API & WebSocket

- `GET /api/health` — Status layanan API.
- `GET /api/nodes` — Daftar definisi node yang terdaftar di `NodeRegistry`.
- `GET / POST /api/workflows`, `GET / PUT / DELETE /api/workflows/:id` — CRUD workflow.
- `POST /api/workflows/:id/validate` — Validasi struktur & konfigurasi workflow.
- `POST /api/workflows/:id/execute` — Menjalankan workflow secara manual.
- `POST /api/workflows/:id/activate` & `/deactivate` — Mengaktifkan/menonaktifkan schedule & webhook trigger.
- `GET /api/executions`, `GET /api/executions/:id`, `POST /api/executions/:id/cancel` — Riwayat & pembatalan eksekusi.
- `GET / POST / DELETE /api/credentials` — Manajemen credential terenkripsi.
- `ALL /webhooks/:path` — Endpoint penerima webhook untuk workflow aktif.
- `WS /ws` — Stream event real-time (`execution.started`, `node.started`, `node.completed`, `node.failed`, `execution.completed`).

---

## Deployment Produksi (Docker & Nginx)

```powershell
pnpm build
docker compose up -d --build
```

Nginx akan menyajikan static build frontend di port `8080` dan meneruskan `/api/`, `/webhooks/`, serta `/ws` ke container API.

---

## Lisensi

Lihat [LICENSE](file:///c:/Users/User/OneDrive/Documents/Mini-Workflow-Automation-Engine/LICENSE).
