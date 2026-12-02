# Speak-Up Classroom

Dokumen ini adalah acuan tunggal untuk kondisi project saat ini. Dokumen perencanaan lama sudah dihapus karena tidak lagi sesuai dengan implementasi.

Speak-Up Classroom adalah aplikasi kelas sederhana bergaya Google Classroom. Dosen mengelola kelas, mahasiswa, tugas, submission, dan nilai. Mahasiswa mengakses kelas tanpa login, cukup dengan memilih nama dan memverifikasi NIM.

> Status saat ini: aplikasi sudah terhubung ke project Supabase baru dan migration dasar sudah dijalankan. Fokus lanjutan: hardening RLS/keamanan sebelum dipakai dengan data nilai final.

---

## 1. Tech stack

- **Next.js 16.2.10** — App Router
- **React 19.2.4** + TypeScript
- **Supabase** (`@supabase/ssr`, `@supabase/supabase-js`) — auth, database, cookie session
- **Tailwind CSS v4** — styling + CSS variable tema
- **lucide-react** — ikon
- **xlsx** — import & export Excel
- **jspdf** + **jspdf-autotable** — export PDF
- **html2pdf.js** — terpasang, belum dipakai
- PWA: `manifest.webmanifest` + `public/sw.js`

Script yang tersedia:

```bash
npm run dev     # development server
npm run build   # production build
npm run start   # jalankan build
npm run lint    # ESLint
```

---

## 2. Menjalankan project

Salin environment contoh lalu isi nilai Supabase:

```bash
cp .env.example .env.local
```

Variabel yang dipakai:

```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

Lalu jalankan:

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`.

---

## 3. Struktur utama

```text
src/
├── app/
│   ├── (auth)/                 # login
│   ├── (dashboard)/dashboard/  # area dosen
│   ├── api/auth/callback/      # callback auth
│   ├── class/                  # area mahasiswa
│   ├── layout.tsx              # metadata, theme init, Navbar, Footer
│   ├── page.tsx                # landing mahasiswa
│   └── globals.css             # tema Tailwind + utility CSS
├── components/ui/              # Navbar, Footer, modal, theme provider
├── lib/supabase/               # client browser, server, middleware
├── proxy.ts                    # proteksi route /dashboard
└── types/index.ts              # tipe data aplikasi
supabase/
└── migration.sql               # tabel + RLS + app_config
public/
├── manifest.webmanifest
├── sw.js
└── icon-*.png
```

---

## 4. Daftar route

| Route | Fungsi |
|---|---|
| `/` | Landing mahasiswa: daftar kelas. Jika sudah login sebagai dosen → `/dashboard`. |
| `/login` | Login dosen. Jika sudah login → `/dashboard`. |
| `/register` | Redirect ke `/login`. |
| `/dashboard` | Grid kelas dosen + buat/edit/hapus kelas lewat modal. |
| `/dashboard/settings` | Nama tampilan, password, judul situs, footer, tema warna. |
| `/dashboard/[classId]` | Detail kelas: daftar tugas dan aksi cepat. |
| `/dashboard/[classId]/students` | Kelola mahasiswa: tambah, edit, hapus. |
| `/dashboard/[classId]/students/upload` | Import mahasiswa dari Excel. |
| `/dashboard/[classId]/tasks/[taskId]` | Daftar submission + input nilai. |
| `/dashboard/[classId]/submissions` | Matriks nilai tugas `link` + export Excel/PDF. |
| `/dashboard/[classId]/blank-scores` | Matriks nilai tugas `blank`. |
| `/class/[classId]` | Mahasiswa cari nama → verifikasi NIM → daftar tugas. |
| `/class/[classId]/answer/[taskId]` | Editor jawaban untuk tugas `blank`. |
| `/api/auth/callback` | Callback OAuth Supabase. |

Route lama yang sekarang hanya `redirect`:

- `/class` → `/`
- `/dashboard/create` → `/dashboard`
- `/dashboard/[classId]/tasks/new` → halaman kelas

---

## 5. Alur dosen

1. Login melalui `/login` dengan email/password Supabase.
2. `/dashboard` menampilkan kelas milik dosen.
3. Buat kelas lewat `CreateClassModal`; edit lewat `EditClassModal`; hapus lewat konfirmasi.
4. Masuk ke detail kelas, lalu:
   - Tambah mahasiswa manual atau import Excel.
   - Buat tugas bertipe `link` atau `blank`.
   - Lihat submission pada halaman tugas, hapus submission jika perlu, isi nilai `0–100`.
   - Lihat rekap nilai di `submissions` untuk tugas `link` dan `blank-scores` untuk tugas `blank`.
5. Export rekap ke `.xlsx` atau `.pdf`.
6. Atur tampilan di `/dashboard/settings`.

### Import Excel

- Header dicari case-insensitive: mengandung `nim` dan `name`/`nama`.
- Baris ditampilkan sebagai preview sebelum disimpan.
- Data di-`upsert` dengan conflict target `(nim, class_id)`.
- NIM tampil diformat dengan utilitas `formatNIM` (pola `XX.XX.XXX`, contoh `L1.G4.001`).

---

## 6. Alur mahasiswa

1. Dari `/`, pilih kelas.
2. Di `/class/[classId]`, cari nama/NIM lalu pilih mahasiswa.
3. Masukkan NIM yang harus sama persis untuk verifikasi.
4. Setelah terverifikasi, daftar tugas tampil.
5. Tugas `link`:
   - Isi URL langsung di halaman tugas.
   - Status berubah menjadi submitted.
6. Tugas `blank`:
   - Buka halaman editor khusus.
   - Draft tersimpan otomatis di browser.
   - Copy, cut, paste, drop, dan context menu diblokir di textarea.
   - Ada peringatan jika keluar dengan draft belum terkirim.
7. Jika sudah submit, mahasiswa tidak bisa mengubah jawaban. Dosen yang harus menghapus submission jika ingin submit ulang.

---

## 7. Model data ringkas

Tabel utama:

| Tabel | Isi penting |
|---|---|
| `classes` | `id`, `name`, `description`, `created_by` |
| `students` | `id`, `nim`, `name`, `class_id`; unik `(nim, class_id)` |
| `tasks` | `id`, `class_id`, `title`, `description`, `task_type` (`link`/`blank`) |
| `submissions` | `id`, `task_id`, `student_id`, `link`, `answer`, `score`, `submitted_at`; unik `(task_id, student_id)` |
| `app_config` | Baris singleton untuk `site_title`, `footer_text`, dan 3 warna tema |

Nilai `score` dibatasi `0–100`.

Tipe TypeScript ada di `src/types/index.ts`.

---

## 8. Authentication & route protection

- Session Supabase disimpan di cookie lewat `@supabase/ssr`.
- `src/lib/supabase/middleware.ts` me-refresh session.
- `src/proxy.ts` (middleware Next 16):
  - `/dashboard/*` harus login → redirect ke `/login?redirect=...`.
  - `/login` jika sudah login → redirect ke `/dashboard`.
- Area mahasiswa **tidak** memakai login Supabase. Verifikasi berbasis NIM + `sessionStorage`.

---

## 9. Tampilan & state browser

### Tema

- 5 tema: Blue, Sage, Lavender, Sky, Blush.
- Warna disimpan ke DB (`app_config`) dan `localStorage`.
- `layout.tsx` menerapkan tema lewat inline script sebelum hydration agar tidak kedip.
- Perubahan settings langsung terasa melalui event browser `site-config-changed`.

### localStorage & sessionStorage

| Key | Fungsi |
|---|---|
| `speak-up-config` | Judul situs, footer, dan warna tema di browser. |
| `student_access_<classId>` | State verifikasi mahasiswa per kelas (sessionStorage). |
| `student_tasks_<studentId>` | Daftar/status tugas yang sudah diakses (sessionStorage). |
| `blank_answer_<studentId>_<taskId>` | Draft jawaban tugas blank (localStorage). |

Draft jawaban dihapus setelah submit atau saat mahasiswa memilih keluar secara sadar.

---

## 10. Komponen UI penting

- `Navbar` — judul situs dinamis, info user, sign out, settings.
- `Footer` — footer dinamis dari `app_config`.
- `Modal` — modal umum.
- `ConfirmModal` — konfirmasi aksi destruktif dengan state loading.
- `CreateClassModal`, `EditClassModal` — CRUD kelas.
- `CreateTaskModal`, `EditTaskModal` — CRUD tugas dengan pilihan tipe.
- `ThemeProvider` — definisi tema, baca/simpan config lokal, terapkan warna.

---

## 11. Kondisi implementasi saat ini

- Migration dasar sudah dijalankan di Supabase project baru; tabel, policy, dan `app_config` sudah aktif.
- Sebagian besar halaman masih mengambil data Supabase langsung dari client component.
- Beberapa server action sudah ada di `dashboard/actions.ts`, `students/actions.ts`, dan `tasks/actions.ts`, tapi belum dipakai di semua tempat.
- UI masih memakai label bahasa Inggris.
- `supabase/migration.sql` adalah schema acuan. `cleanup.sql` sudah dihapus karena berisi perintah destruktif untuk schema lama.
- RLS saat ini masih permisif untuk area mahasiswa: `submissions` bisa dibaca dan di-insert oleh anon. Ini dipertahankan dulu agar alur tanpa login berjalan, tapi harus dikunci sebelum dipakai untuk nilai final.
- `html2pdf.js` masih terpasang tapi belum digunakan; export PDF memakai `jspdf` + `jspdf-autotable`.
- Belum ada git repository di folder ini.
