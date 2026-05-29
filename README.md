# Medify WhatsApp Bot — RS Mulia Bogor

WhatsApp chatbot untuk layanan pendaftaran rawat jalan online RS Mulia Bogor (Pajajaran), dibangun di atas Baileys (unofficial WhatsApp Web API) dan terintegrasi dengan REST API Medify.

---

## Fitur

| Fitur | Deskripsi |
|---|---|
| 📋 Pendaftaran Rawat Jalan | Daftar sebagai pasien baru (form satu pesan) atau pasien lama (cari via No. RM / NIK) |
| 📅 Jadwal Dokter | Lihat jadwal praktek dokter per poliklinik |
| 🛏️ Status Ketersediaan Tempat Tidur | Cek kamar rawat inap secara real-time |
| 🔖 Status Antrian / Booking | Cek status pendaftaran yang sudah dibuat |

---

## Tech Stack

| Layer | Teknologi |
|---|---|
| Runtime | Node.js v20+ |
| Module system | ESM (`"type": "module"`) |
| WhatsApp client | [@whiskeysockets/baileys](https://github.com/WhiskeySockets/Baileys) v6.6.0 |
| HTTP client | axios v1.x |
| Env config | dotenv v16 |
| Logging | pino v9 |
| QR terminal | qrcode-terminal |
| Dev server | nodemon |
| Backend API | Medify REST API (`https://rs-mulia-pajajaran.medifyapp.com`) |

---

## Struktur Proyek

```
.
├── index.js                  # Entry point
├── .env                      # Konfigurasi environment (tidak di-commit)
├── src/
│   ├── bot/
│   │   ├── index.js          # Baileys client, koneksi, routing pesan
│   │   ├── messageHandler.js # FSM router — deteksi intent & state handling
│   │   └── stateManager.js   # In-memory session (per nomor HP, timeout 30 menit)
│   ├── config/
│   │   └── index.js          # Baca dan ekspor env vars
│   ├── flows/
│   │   ├── registration.js   # Flow pendaftaran rawat jalan
│   │   ├── schedule.js       # Flow cek jadwal dokter
│   │   ├── bedStatus.js      # Flow status tempat tidur
│   │   └── queueCheck.js     # Flow cek status antrian/booking
│   ├── services/
│   │   └── medifyApi.js      # Wrapper Medify API (auth, request, logging)
│   └── utils/
│       ├── dateHelper.js     # Helper tanggal (format, parse, jadwal tersedia)
│       ├── formatter.js      # Format pesan WhatsApp (numberedList, formatPatient, dll)
│       └── validator.js      # Validasi input (NIK, tanggal, pickFromList)
└── logs/
    └── api.log               # Log semua request/response ke Medify API
```

---

## Setup

### 1. Prasyarat

- **Node.js v20+** — [download](https://nodejs.org)
- Nomor WhatsApp aktif untuk dijadikan nomor bot (disarankan nomor terpisah)
- Kredensial akun Medify (email + password)

### 2. Clone & Install

```bash
git clone <repo-url>
cd Chalengge
npm install
```

### 3. Konfigurasi `.env`

Buat file `.env` di root proyek:

```env
MEDIFY_BASE_URL=https://rs-mulia-pajajaran.medifyapp.com
MEDIFY_EMAIL=your-email@example.com
MEDIFY_PASSWORD=your-password
SESSION_TIMEOUT_MINUTES=30
BOT_NAME=RS Mulia Bogor
```

> **Catatan:** Kredensial Medify (`MEDIFY_EMAIL` / `MEDIFY_PASSWORD`) harus valid. Dapatkan dari tim Medify.

---

## Menjalankan Bot

### Mode Development (auto-restart saat file berubah)

```bash
npm run dev
```

### Mode Production

```bash
npm start
```

### Scan QR

Saat pertama kali dijalankan, QR code akan muncul di terminal. Scan menggunakan WhatsApp di HP yang akan digunakan sebagai nomor bot:

1. Buka WhatsApp → **Linked Device**
2. Tap **Tautkan Perangkat**
3. Scan QR yang muncul di terminal

Setelah berhasil, sesi tersimpan di folder `auth_info_baileys/` dan bot tidak perlu scan ulang selama sesi masih valid.

---

## Log API

Semua request dan response ke Medify API dicatat di `logs/api.log` dalam format JSON per baris (NDJSON). Berguna untuk debugging integrasi API.

```bash
# Lihat log terbaru
Get-Content logs\api.log -Tail 20   # PowerShell
tail -n 20 logs/api.log             # Linux/macOS
```

---

## Alur Percakapan

```
User kirim pesan pertama
  └─ Bot menyapa secara conversational (tidak langsung tampilkan menu)

User menyebut intent (daftar / jadwal / kamar / antrian)
  └─ Bot langsung masuk ke flow yang sesuai

User tidak jelas 2x berturut-turut
  └─ Bot tampilkan menu bernomor sebagai fallback

Ketik 0 kapan saja → batalkan & kembali ke menu
Ketik "menu" kapan saja → reset sesi & tampilkan menu
```

