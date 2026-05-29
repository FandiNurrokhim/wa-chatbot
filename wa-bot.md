# 📌 Medify WhatsApp Bot — Technical Design Document

## 1. Overview

Dokumen ini mendefinisikan arsitektur, teknologi, alur sistem, dan requirement untuk pengembangan **WhatsApp Bot Pendaftaran Medify**.

Tujuan utama:

* Memungkinkan pasien melakukan pendaftaran via WhatsApp
* Mendukung cek jadwal dokter & ketersediaan bed
* Terintegrasi dengan sistem Medify (API atau DB)

---

## 2. WhatsApp Integration Options

| Opsi                  | Pro                   | Kontra                        | Use Case        |
| --------------------- | --------------------- | ----------------------------- | --------------- |
| **Baileys (Node.js)** | Gratis, cepat setup   | Non-official, risiko banned   | Demo cepat      |
| **whatsapp-web.js**   | Dokumentasi bagus     | Butuh Chromium, risiko banned | Demo cepat      |
| **Fonnte API**        | Stabil, ada dashboard | Berbayar                      | Semi-production |
| **Meta Cloud API**    | Official, scalable    | Setup lama, verifikasi bisnis | Production      |

### ✅ Rekomendasi

* **Deadline cepat (≤3 hari)**: Baileys / whatsapp-web.js
* **Semi production**: Fonnte
* **Production**: Meta Cloud API

---

## 3. System Architecture

```
WhatsApp Client (Baileys / Fonnte)
        ↓
Node.js + Express (Bot Engine)
        ↓
Session Manager (FSM + Redis/Memory)
        ↓
Service Layer (API Medify / DB)
        ↓
MySQL Database
```

### Kenapa Node.js?

* Library WhatsApp native di Node.js
* Event-driven → cocok untuk chat bot
* Lebih cepat untuk prototyping dibanding Laravel

---

## 4. Core Components

### 4.1 Bot Engine

* Handle incoming message
* Routing berdasarkan intent
* Integrasi dengan FSM

### 4.2 Session Manager

* Menyimpan state tiap nomor WA
* Implementasi:

  * Development: in-memory Map
  * Production: Redis

### 4.3 Conversation Engine

* FSM (Finite State Machine)
* Optional: AI/NLP layer (OpenAI / Claude)

---

## 5. Conversation State Machine (FSM)

```
IDLE
  ├── REGISTRATION_FLOW
  │     ├── ASK_RM_NIK
  │     ├── ASK_PAYMENT_METHOD
  │     ├── ASK_POLYCLINIC
  │     ├── ASK_DOCTOR
  │     ├── ASK_DATE
  │     └── CONFIRM → GENERATE_BOOKING_CODE
  │
  ├── CHECK_DOCTOR_SCHEDULE
  │
  └── CHECK_BED_AVAILABILITY
```

---

## 6. Database Design

### 6.1 Bot Session

```sql
bot_sessions (
  id INT,
  wa_number VARCHAR,
  state VARCHAR,
  temp_data JSON,
  updated_at TIMESTAMP
)
```

### 6.2 Master Data

```sql
polyclinics (id, name, code)

doctors (id, name, polyclinic_id)

doctor_schedules (
  id,
  doctor_id,
  day,
  start_time,
  end_time,
  quota
)

beds (
  id,
  ward_name,
  total,
  occupied,
  available
)
```

### 6.3 Booking

```sql
bookings (
  id,
  rm_number,
  nik,
  patient_name,
  doctor_id,
  schedule_id,
  booking_date,
  booking_code,
  payment_method,
  status,
  created_via
)

patients (
  id,
  rm_number,
  nik,
  name,
  phone,
  dob
)
```

---

## 7. Required Inputs (MANDATORY BEFORE DEVELOPMENT)

### 7.1 Medify API Access

* Base URL
* Authentication method (API Key / Bearer / Basic)
* Endpoint:

  * Get patient by RM/NIK
  * Get doctor list
  * Get schedule
  * Submit booking

---

### 7.2 Master Data

* List poliklinik + kode
* Format No RM (contoh: `001234` atau `RM-001234`)
* Format booking code
* Metode pembayaran:

  * BPJS
  * Umum
  * Asuransi

---

### 7.3 WhatsApp Setup

* Nomor WA aktif
* Tidak terhubung dengan device lain (untuk Baileys)
* Izin scan QR untuk demo

---

### 7.4 Business Rules

| Rule           | Pertanyaan                             |
| -------------- | -------------------------------------- |
| Pasien lama    | Berdasarkan RM/NIK?                    |
| Estimasi waktu | Berdasarkan slot atau urutan?          |
| Kuota dokter   | Per slot berapa?                       |
| Multi pasien   | 1 nomor WA boleh daftar banyak pasien? |

---

### 7.5 Development Scope

* Data:

  * Mock atau real API?
* Booking:

  * Masuk ke Medify atau hanya DB bot?

---

## 8. Project Structure

```
medify-wa-bot/
├── src/
│   ├── bot/
│   │   ├── index.js
│   │   ├── messageHandler.js
│   │   └── stateManager.js
│   │
│   ├── flows/
│   │   ├── registration.js
│   │   ├── doctorSchedule.js
│   │   └── bedStatus.js
│   │
│   ├── services/
│   │   ├── medifyApi.js
│   │   ├── bookingService.js
│   │   └── patientService.js
│   │
│   ├── db/
│   │   └── mysql.js
│   │
│   └── utils/
│       ├── formatter.js
│       └── validator.js
│
├── .env
├── package.json
└── README.md
```

---

## 9. Development Strategy

### Phase 1 (Day 1)

* Setup WhatsApp client
* Basic message handler
* FSM skeleton

### Phase 2 (Day 2)

* Registration flow
* Mock data (doctor, schedule)
* Booking simulation

### Phase 3 (Day 3)

* Integrasi Medify API
* Validasi data pasien
* Generate booking code

---

## 10. Optional Enhancements

* AI intent detection (OpenAI / Claude)
* Dashboard admin
* Reminder via WhatsApp
* Multi-language support
* Logging & analytics

---

## 11. Key Risks

| Risk                    | Mitigation                |
| ----------------------- | ------------------------- |
| WA banned (Baileys)     | Gunakan Fonnte / Meta API |
| API Medify tidak stabil | Cache & fallback          |
| Conversation stuck      | Timeout + reset state     |

---

## 12. Summary

Sistem ini menggunakan:

* **Node.js (event-driven bot engine)**
* **FSM untuk conversation flow**
* **MySQL untuk persistence**
* **API Medify sebagai source of truth**

Dengan struktur ini:

* Mudah di-scale
* Cepat dikembangkan
* Modular & maintainable

---
