PRODUCT REQUIREMENTS
DOCUMENT

FLOWFORGE

Visual Workflow Automation Platform

| Informasi Dokumen | Detail |

| --- | --- |

| Jenis dokumen | Product Requirements Document (PRD) |

| Produk | FlowForge (nama sementara) |

| Versi | 1.0 – Draft PRD |

| Tanggal | 10 Desember 2026 |

| Status | Draft untuk validasi kebutuhan dan scope MVP |

| Basis penyusunan | Technical Architecture & Implementation Plan yang diberikan |

Dokumen kebutuhan produk untuk pengembangan MVP


## 1. Ringkasan Produk

FlowForge adalah platform otomasi workflow visual yang memungkinkan pengguna menyusun proses otomatis dengan menghubungkan node pada sebuah canvas, mengatur konfigurasi tiap node, lalu menjalankan workflow secara manual maupun otomatis. Produk ini terinspirasi dari pola penggunaan n8n, tetapi menggunakan workflow execution engine milik sendiri.

MVP ditujukan untuk penggunaan single-user, berjalan secara local-first tanpa database, dan disiapkan agar dapat dipindahkan dari laptop ke VPS tanpa perubahan besar pada struktur aplikasi.


## 2. Visi, Tujuan, dan Nilai Produk


### 2.1 Visi

Menyediakan alat otomasi visual yang ringan, dapat dijalankan secara mandiri, mudah diperluas melalui sistem node, dan tidak bergantung pada layanan database atau infrastruktur cloud untuk penggunaan awal.


### 2.2 Tujuan MVP

- Pengguna dapat membuat workflow melalui editor visual berbasis node dan koneksi.

- Pengguna dapat mengonfigurasi node tanpa menulis kode untuk alur dasar.

- Workflow dapat divalidasi, disimpan sebagai file JSON, dibuka kembali, dan dieksekusi.

- Pengguna dapat memantau status eksekusi secara real-time serta melihat riwayat eksekusi.

- Workflow dapat dijalankan melalui manual trigger, schedule trigger, dan webhook trigger.

- Aplikasi dapat dijalankan di lingkungan lokal dan disiapkan untuk deployment ke VPS.


### 2.3 Indikator Keberhasilan

| Indikator | Target/definisi keberhasilan MVP |

| --- | --- |

| Pembuatan workflow | Pengguna dapat membuat workflow baru, menambah node, dan menghubungkan node. |

| Persistensi | Workflow tersimpan ke JSON dan tetap tersedia setelah backend restart. |

| Eksekusi | Workflow valid dapat dijalankan dan menghasilkan status serta output node. |

| Monitoring | Status eksekusi diterima frontend melalui WebSocket. |

| Otomasi | Manual dan schedule trigger berfungsi; webhook tersedia sesuai konfigurasi jaringan. |

| Keamanan dasar | Credential terenkripsi, log disanitasi, dan HTTP node memiliki perlindungan SSRF. |

| Portabilitas | Build produksi dapat dijalankan di lingkungan lokal dan dipindahkan ke VPS. |


## 3. Pengguna Sasaran dan Kebutuhan

MVP menggunakan model single-user. Persona berikut merupakan gambaran pengguna sasaran berdasarkan tujuan produk, bukan pembatasan permanen untuk versi berikutnya.

| Persona | Kebutuhan utama | Manfaat FlowForge |

| --- | --- | --- |

| Pengguna teknis / developer | Membuat integrasi API dan proses otomatis tanpa membangun setiap integrasi dari nol. | Visual editor, HTTP node, node registry, dan execution log. |

| Pengguna operasional / power user | Menjalankan tugas berulang dan menerima notifikasi otomatis. | Schedule trigger, Telegram node, dan execution monitoring. |

| Pengelola aplikasi | Menjalankan aplikasi secara lokal serta memindahkannya ke server. | File-based storage, konfigurasi environment, dan deployment yang portabel. |


## 4. Ruang Lingkup Produk


### 4.1 Termasuk dalam MVP

- Dashboard dan navigasi untuk workflow, executions, serta settings.

- Visual workflow editor menggunakan React Flow.

- Pembuatan, pengubahan, penghapusan, penyimpanan, dan pemuatan workflow.

- Node library dan konfigurasi node berbasis schema.

- Workflow validation, graph resolution, cycle detection, dan sequential execution.

- Execution context untuk menyimpan dan membaca output node.

- Execution status dan event real-time melalui WebSocket.

- Penyimpanan workflow, execution log, settings, dan credential menggunakan filesystem.

- Manual Trigger, Schedule Trigger, Webhook Trigger, HTTP Request, IF Condition, Set Variables, Telegram, JSON Transform, dan Delay.

- Timeout, cancellation, error handling, batas eksekusi, serta keamanan dasar.

- Local development dan kesiapan deployment produksi dengan Nginx/Docker sebagai opsi.


### 4.2 Tidak Termasuk dalam MVP

- Multi-user authentication dan role-based access.

- Collaborative editing secara bersamaan.

- Plugin marketplace.

- AI Agent Builder sebagai fitur penuh.

- Parallel distributed execution dan orkestrasi lintas server.

- Cloud synchronization.

- Code Node yang menjalankan arbitrary user code di proses backend utama.


### 4.3 Batasan Produk

- MVP dirancang untuk satu pengguna dan satu instance aplikasi.

- Penyimpanan menggunakan file JSON, bukan database relasional atau NoSQL.

- Eksekusi awal dilakukan secara sequential; eksekusi paralel ditunda.

- Webhook publik membutuhkan endpoint yang dapat dijangkau dari internet; localhost saja tidak otomatis menerima request publik.

- Ketersediaan workflow terjadwal bergantung pada aplikasi/backend yang sedang berjalan.


## 5. Alur Pengguna Utama

1. Pengguna membuka dashboard dan memilih membuat workflow baru.

1. Pengguna memberi nama workflow dan masuk ke canvas editor.

1. Pengguna menambahkan node dari node library ke canvas.

1. Pengguna menghubungkan output node ke input node lain.

1. Pengguna memilih node dan mengisi konfigurasi pada configuration panel.

1. Pengguna menjalankan validasi workflow; sistem menampilkan kesalahan jika struktur atau konfigurasi tidak valid.

1. Pengguna menyimpan workflow. Sistem menulis definisi workflow ke file JSON.

1. Pengguna menekan Execute atau mengaktifkan trigger terjadwal/webhook.

1. Backend membuat execution context dan menjalankan node berdasarkan dependency serta kondisi cabang.

1. Frontend menerima event real-time dan menampilkan status node serta hasil eksekusi.

1. Pengguna membuka execution history untuk memeriksa hasil dan error sebelumnya.


## 6. Kebutuhan Fungsional

| ID | Area | Kebutuhan | Prioritas |

| --- | --- | --- | --- |

| FR-01 | Manajemen workflow | Sistem menyediakan daftar workflow dan fungsi create, read, update, delete. | MVP |

| FR-02 | Visual editor | Pengguna dapat menambah, memindahkan, menghubungkan, dan menghapus node pada canvas. | MVP |

| FR-03 | Konfigurasi node | Sistem menampilkan form konfigurasi sesuai schema node, bukan form hardcoded per node. | MVP |

| FR-04 | Validasi workflow | Sistem memeriksa tipe node, konfigurasi, koneksi, trigger, dan struktur graph sebelum eksekusi. | MVP |

| FR-05 | Graph resolver | Sistem mendeteksi cycle dan menentukan urutan eksekusi berdasarkan dependency. | MVP |

| FR-06 | Conditional branching | IF node menentukan jalur true/false dan engine hanya menjalankan cabang yang dipilih. | MVP |

| FR-07 | Node registry | Backend menyediakan registry untuk mendaftarkan dan mengambil definisi node berdasarkan type dan version. | MVP |

| FR-08 | Execution context | Setiap eksekusi memiliki execution ID, variabel, output per node, log, dan mekanisme cancellation. | MVP |

| FR-09 | Eksekusi manual | Pengguna dapat menjalankan workflow melalui tombol Execute. | MVP |

| FR-10 | Schedule trigger | Sistem menjalankan workflow aktif berdasarkan cron expression dan memulihkan jadwal setelah restart. | MVP |

| FR-11 | Webhook trigger | Sistem menyediakan endpoint untuk memulai workflow melalui HTTP request. | MVP |

| FR-12 | Execution monitoring | Frontend menerima event execution dan status node secara real-time melalui WebSocket. | MVP |

| FR-13 | Execution history | Sistem menyimpan dan menampilkan daftar serta detail eksekusi. | MVP |

| FR-14 | Cancellation dan timeout | Pengguna/sistem dapat membatalkan eksekusi dan menghentikan proses yang melewati batas waktu. | MVP |

| FR-15 | Credential management | Credential disimpan terpisah dari konfigurasi workflow dan dienkripsi. | MVP |

| FR-16 | Node HTTP Request | Node dapat mengirim request HTTP dengan konfigurasi method, URL, dan parameter terkait. | MVP |

| FR-17 | Node Telegram | Node dapat mengirim notifikasi Telegram menggunakan credential yang tersimpan. | MVP |

| FR-18 | Impor/ekspor dan pemulihan | Format JSON memungkinkan workflow dicadangkan dan dipindahkan; dukungan UI impor/ekspor perlu dipastikan pada implementasi. | Perlu validasi |


## 7. User Stories dan Acceptance Criteria


### US-01 — Membuat workflow

Sebagai pengguna, saya ingin membuat workflow baru agar dapat mulai menyusun automasi.

- Pengguna dapat membuat workflow dengan nama.

- Workflow baru tampil pada daftar workflow.

- Workflow memiliki ID unik dan struktur awal yang valid.


### US-02 — Menyusun node

Sebagai pengguna, saya ingin menambahkan dan menghubungkan node agar dapat menggambarkan alur proses.

- Node dapat ditambahkan dari node library.

- Node dapat dipindahkan pada canvas.

- Koneksi hanya dapat dibuat pada handle yang kompatibel.

- Perubahan canvas menandai workflow sebagai belum tersimpan.


### US-03 — Mengonfigurasi node

Sebagai pengguna, saya ingin mengisi konfigurasi node agar node menjalankan tugas yang saya butuhkan.

- Panel konfigurasi mengikuti schema node.

- Input tidak valid ditandai dengan pesan yang dapat dipahami.

- Konfigurasi tersimpan bersama definisi workflow.


### US-04 — Menjalankan workflow

Sebagai pengguna, saya ingin menjalankan workflow secara manual agar dapat menguji automasi.

- Workflow divalidasi sebelum mulai.

- Sistem menghasilkan execution ID.

- Node dijalankan sesuai urutan dependency.

- Status akhir tercatat sebagai completed atau failed.


### US-05 — Memantau eksekusi

Sebagai pengguna, saya ingin melihat status node secara langsung agar dapat mengetahui kemajuan dan kegagalan.

- Frontend menerima event started/completed/failed.

- Status visual node diperbarui sesuai event.

- Detail error ditampilkan tanpa membocorkan secret.


### US-06 — Menyimpan workflow

Sebagai pengguna, saya ingin workflow tersimpan agar dapat dibuka kembali setelah aplikasi dimulai ulang.

- Workflow ditulis ke file JSON.

- Penulisan menggunakan mekanisme atomic write.

- Workflow dapat dimuat kembali setelah backend restart.


### US-07 — Menjadwalkan workflow

Sebagai pengguna, saya ingin workflow aktif berjalan berdasarkan jadwal agar proses berulang tidak perlu dipicu manual.

- Cron expression divalidasi.

- Hanya workflow aktif yang dijadwalkan.

- Sistem mencegah overlap sesuai kebijakan concurrency.

- Jadwal dimuat kembali setelah restart.


## 8. Kebutuhan Non-Fungsional

| ID | Kategori | Persyaratan |

| --- | --- | --- |

| NFR-01 | Bahasa dan konsistensi | Seluruh stack aplikasi menggunakan TypeScript. |

| NFR-02 | Arsitektur | Modular monolith dengan pemisahan modul frontend, application, engine, storage, scheduler, dan integrations. |

| NFR-03 | Persistensi | File workflow ditulis secara atomic; operasi tulis bersamaan dikendalikan. |

| NFR-04 | Keamanan credential | Credential dienkripsi menggunakan AES-256-GCM; encryption key disediakan melalui environment variable. |

| NFR-05 | Keamanan HTTP | HTTP node menerapkan SSRF protection, validasi URL dan DNS, serta pemeriksaan redirect. |

| NFR-06 | Validasi input | Request API dan konfigurasi node divalidasi menggunakan Zod. |

| NFR-07 | Keamanan jaringan | Backend bind ke localhost secara default; WebSocket memvalidasi origin dan kontrol akses. |

| NFR-08 | Privasi log | Token, password, dan data sensitif tidak ditulis ke log atau execution history tanpa sanitasi. |

| NFR-09 | Reliabilitas | Sistem menyediakan timeout, cancellation, error handling, backup sebelum perubahan penting, dan retention policy log. |

| NFR-10 | Portabilitas | Path dan konfigurasi tidak di-hardcode; data disimpan di direktori yang dapat dipindahkan. |

| NFR-11 | Maintainability | Node baru dapat ditambahkan melalui Node Registry tanpa mengubah keseluruhan engine. |

| NFR-12 | Observability | Log aplikasi dan event eksekusi dapat digunakan untuk menelusuri kegagalan. |


## 9. Spesifikasi Node MVP

| Node | Kategori | Perilaku yang diharapkan |

| --- | --- | --- |

| Manual Trigger | Trigger | Memulai workflow melalui tindakan Execute dari pengguna. |

| Schedule Trigger | Trigger | Memulai workflow berdasarkan cron expression. |

| Webhook Trigger | Trigger | Memulai workflow ketika endpoint menerima HTTP request. |

| HTTP Request | Core / Integration | Mengirim request HTTP dan meneruskan response sebagai output. |

| IF Condition | Logic | Mengevaluasi kondisi dan memilih output true atau false. |

| Set Variables | Data | Membuat atau mengubah variabel yang tersedia di execution context. |

| Telegram | Integration | Mengirim notifikasi Telegram menggunakan credential reference. |

| JSON Transform | Data | Mengolah atau memetakan data JSON. |

| Delay | Utility | Menunda proses selama durasi yang dikonfigurasi. |

| Code Node | Advanced | Ditunda; jika dikembangkan harus berjalan dalam proses terisolasi. |


## 10. Informasi, Data, dan Penyimpanan

Sistem tidak menggunakan database. Persistent data disimpan pada filesystem dengan struktur konseptual berikut:

- data/workflows/ — definisi workflow dalam file JSON.

- data/executions/ — execution record dan log, dikelompokkan berdasarkan tahun.

- data/settings/ — pengaturan aplikasi.

- data/credentials/ — credential terenkripsi.

Entitas data utama:

| Entitas | Atribut inti |

| --- | --- |

| Workflow | id, name, version, active, nodes, edges, createdAt, updatedAt |

| Workflow Node | id, type, position, config |

| Workflow Edge | id, source, target, sourceHandle, targetHandle |

| Execution | executionId, workflowId, status, timestamps, node outputs, logs |

| Credential | credentialId, type, encrypted payload; kunci enkripsi disimpan di environment |

Aturan penyimpanan: gunakan temporary file lalu rename (atomic write), kendalikan concurrent writes, validasi path, batasi permission file credential, lakukan backup sebelum perubahan penting, dan terapkan retention policy untuk execution logs.


## 11. API dan Integrasi

| Method | Endpoint | Tujuan |

| --- | --- | --- |

| GET | /api/workflows | Daftar workflow |

| POST | /api/workflows | Membuat workflow |

| GET | /api/workflows/:id | Detail workflow |

| PUT | /api/workflows/:id | Memperbarui workflow |

| DELETE | /api/workflows/:id | Menghapus workflow |

| POST | /api/workflows/:id/validate | Validasi workflow |

| POST | /api/workflows/:id/execute | Menjalankan workflow |

| POST | /api/workflows/:id/activate | Mengaktifkan workflow |

| POST | /api/workflows/:id/deactivate | Menonaktifkan workflow |

| GET | /api/executions | Daftar execution |

| GET | /api/executions/:id | Detail execution |

| POST | /api/executions/:id/cancel | Membatalkan execution |

| GET | /api/nodes | Daftar node tersedia |

WebSocket event minimum:

- execution.started

- node.started

- node.completed

- node.failed

- execution.completed

Event minimal membawa executionId dan/atau nodeId sesuai jenis event. Output dan pesan error yang dikirim ke frontend harus disanitasi.


## 12. Arsitektur dan Teknologi

| Lapisan | Teknologi / keputusan |

| --- | --- |

| Frontend | React + Vite + TypeScript |

| Visual editor | React Flow (@xyflow/react) |

| State management | Zustand |

| Styling dan icon | Tailwind CSS dan lucide-react |

| Backend API | Node.js + Fastify + TypeScript |

| Validasi | Zod |

| Scheduler | node-cron |

| Logging | Pino |

| Komunikasi | REST API dan WebSocket |

| Persistence | Filesystem / JSON files |

| Deployment | Local-first; Nginx, Docker, dan VPS sebagai target deployment |

| Workspace | Monorepo dengan pnpm workspace |

Arsitektur yang ditetapkan adalah modular monolith dengan event-driven execution. Frontend tidak berinteraksi langsung dengan engine; komunikasi dilakukan melalui kontrak REST API dan WebSocket. Nginx berfungsi sebagai static server dan reverse proxy pada deployment produksi.


## 13. Keamanan dan Pengendalian Risiko

| Risiko | Dampak | Mitigasi yang direncanakan |

| --- | --- | --- |

| SSRF melalui HTTP node | Request ke localhost, private IP, atau metadata endpoint dapat mengekspos layanan internal. | Validasi URL sebelum request dan setelah DNS resolution; validasi redirect; blokir private/internal ranges. |

| Kebocoran credential | Token dapat masuk ke workflow atau log. | Simpan credential terpisah dan terenkripsi; gunakan credentialId; redaksi log. |

| Eksekusi menggantung | Node dapat berjalan terlalu lama. | Timeout, AbortSignal, cancellation, dan batas concurrency. |

| Korupsi file | Proses tulis bersamaan atau crash dapat merusak JSON. | Atomic write, write lock/queue, backup, dan validasi file. |

| Penyalahgunaan Code Node | Arbitrary code dapat mengakses environment backend. | Tidak masuk MVP; jika dibuat, jalankan dalam sandbox/process terisolasi dengan resource limits. |

| Akses WebSocket tidak sah | Event eksekusi dapat terbaca pihak yang tidak berhak. | Validasi origin dan kontrol akses koneksi. |


## 14. Roadmap Implementasi

| Tahap | Aktivitas | Deliverable |

| --- | --- | --- |

| Minggu 1 — Foundation & Visual Editor | Setup monorepo, React/Vite, Fastify, dashboard, React Flow, custom node, drag-and-drop, koneksi node. | Visual workflow editor. |

| Minggu 2 — Backend & Engine | Workflow schema, Node Registry, Graph Resolver, cycle detection, Node Executor, Execution Context, HTTP Request dan IF node. | Workflow dapat dieksekusi. |

| Minggu 3 — Persistence & Automation | JSON storage, CRUD, execution history, WebSocket, Manual/Schedule/Webhook Trigger, Telegram integration. | Workflow tersimpan dan berjalan otomatis. |

| Minggu 4 — Hardening & Deployment | Error handling, retry/timeout, cancellation, credential encryption, SSRF protection, testing, production build, Nginx opsional, Dockerfile, dokumentasi. | MVP siap dijalankan lokal dan dipindahkan ke VPS. |


## 15. Definition of Done

- [ ] Pengguna dapat membuat workflow baru.

- [ ] Pengguna dapat menambahkan dan menghubungkan node.

- [ ] Workflow dapat disimpan ke JSON.

- [ ] Workflow dapat dibuka kembali setelah backend restart.

- [ ] Manual Trigger berjalan.

- [ ] Schedule Trigger berjalan.

- [ ] HTTP Request Node berfungsi.

- [ ] IF Condition mendukung branching true/false.

- [ ] Telegram Node dapat mengirim notifikasi.

- [ ] Status eksekusi tampil secara real-time.

- [ ] Execution history tersimpan dan dapat dilihat.

- [ ] Error handling dan timeout berfungsi.

- [ ] Credential tersimpan dalam bentuk terenkripsi.

- [ ] Aplikasi dapat dijalankan tanpa VPS.

- [ ] Production build dapat disajikan melalui Nginx.


## 16. Pengujian dan Quality Assurance

| Jenis pengujian | Cakupan minimum |

| --- | --- |

| Unit test | HTTP node, IF node, schema validation, helper engine. |

| Integration test | Workflow Engine dengan JSON Storage; Workflow CRUD. |

| Graph test | Cycle detection, dependency resolution, conditional branch. |

| API test | Endpoint workflow, validation, execution, cancellation. |

| WebSocket test | Event execution.started, node status, execution.completed. |

| End-to-end test | Membuat workflow, menyimpan, menjalankan, dan melihat hasil. |

| Recovery test | Restart backend dan memuat ulang workflow serta schedule aktif. |

| Concurrency test | Dua operasi yang mengubah file workflow secara bersamaan. |

Skenario negatif yang wajib diuji:

- Workflow memiliki koneksi yang tidak valid.

- Workflow memiliki circular dependency.

- HTTP Request mengalami timeout.

- Node gagal di tengah eksekusi.

- Pengguna membatalkan execution.

- Backend restart ketika workflow aktif.

- Dua request mencoba mengubah file workflow secara bersamaan.


## 17. Asumsi, Ketergantungan, dan Pertanyaan Terbuka


### 17.1 Asumsi yang digunakan

- Nama FlowForge masih bersifat sementara.

- MVP hanya digunakan oleh satu pengguna pada satu instance.

- Tidak ada database; filesystem menjadi sumber persistensi.

- Eksekusi awal bersifat sequential.

- Aplikasi harus dapat berjalan lokal sebelum dipindahkan ke VPS.


### 17.2 Hal yang perlu diputuskan sebelum implementasi final

- Apakah impor dan ekspor workflow harus tersedia melalui UI pada MVP, atau cukup melalui file JSON?

- Apakah autentikasi lokal sederhana diperlukan ketika aplikasi dipasang pada VPS?

- Berapa batas default durasi eksekusi, jumlah node per workflow, ukuran response HTTP, retry, dan concurrency?

- Bagaimana kebijakan retention execution history (jumlah hari atau batas ukuran)?

- Apakah webhook perlu autentikasi/signature pada MVP?

- Apakah Telegram merupakan satu-satunya integrasi notifikasi awal?


## 18. Referensi Teknis

- React Flow: https://reactflow.dev/

- Fastify: https://fastify.dev/docs/latest/

- Node.js: https://nodejs.org/docs/latest/api/

- Nginx: https://nginx.org/en/docs/

- Zod: https://zod.dev/


---

*— Akhir Dokumen —*
