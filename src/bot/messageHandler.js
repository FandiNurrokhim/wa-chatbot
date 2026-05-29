import sm from './stateManager.js';
import * as registration from '../flows/registration.js';
import * as schedule from '../flows/schedule.js';
import * as bedStatus from '../flows/bedStatus.js';
import * as queueCheck from '../flows/queueCheck.js';
import config from '../config/index.js';

const MENU_TEXT = `🏥 *${config.bot.name}*
_Layanan Pendaftaran Online_

Pilih layanan:
1️⃣ Daftar Rawat Jalan
2️⃣ Cek Jadwal Dokter
3️⃣ Ketersediaan Kamar Rawat Inap
4️⃣ Cek Antrian / Status Pendaftaran`;

const GREETING_TEXT = `Halo! 👋 Selamat datang di *${config.bot.name}*.

Ada yang bisa saya bantu? Silakan ceritakan keperluan Anda, misalnya:
• _"Saya mau daftar berobat"_
• _"Cek jadwal dokter penyakit dalam"_
• _"Ada kamar rawat inap yang kosong?"_
• _"Cek status antrian saya"_`;

const UNCLEAR_TEXT = `Maaf, saya kurang mengerti maksud Anda. 🙏

Saya bisa membantu dengan:
• *Daftar berobat* — pendaftaran rawat jalan
• *Jadwal dokter* — cek jadwal praktik
• *Kamar rawat inap* — ketersediaan kamar
• *Status antrian* — cek nomor antrian

Silakan ceritakan keperluan Anda.`;

function detectIntent(text) {
  const t = text.toLowerCase().trim();

  // Angka eksplisit dari menu
  if (/^1$/.test(t)) return '1';
  if (/^2$/.test(t)) return '2';
  if (/^3$/.test(t)) return '3';
  if (/^4$/.test(t)) return '4';

  // Pendaftaran / rawat jalan
  if (/daftar|pendaftaran|rawat jalan|berobat|periksa|konsultasi|kontrol|mau ke dokter|sakit|poli/.test(t)) return '1';

  // Jadwal dokter
  if (/jadwal|schedule|praktek|praktik|jam buka|dokter (ada|buka|praktek|masuk|hari)/.test(t)) return '2';
  if (/^(dokter|dr\.?\s)/.test(t)) return '2';

  // Kamar / rawat inap
  if (/kamar|\bbed\b|rawat inap|bangsal|opname|tempat tidur|\binap\b|kapasitas/.test(t)) return '3';

  // Antrian / status booking
  if (/antrian|\bantre\b|nomor antrian|status|booking saya|pendaftaran saya|sudah daftar|tiket/.test(t)) return '4';

  // Sapaan murni tanpa intent
  if (/^(halo|hai|hi|hello|hei|hey|selamat (pagi|siang|sore|malam)|assalam|permisi|p+|test|tes)[.!?]?$/i.test(t)) return 'GREET';

  return null;
}

function routeIntent(intent, phone) {
  switch (intent) {
    case '1': return registration.startRegistration(phone);
    case '2':
      sm.setState(phone, 'SCH_SELECT_CLINIC');
      return schedule.startFlow(phone);
    case '3':
      sm.setState(phone, 'BED_STATUS');
      return bedStatus.startFlow(phone);
    case '4': return queueCheck.startFlow(phone);
  }
}

async function handleMessage(phone, text) {
  const trimmed = text.trim();
  const session = sm.getOrCreate(phone);

  // Ketik "menu" kapan saja untuk melihat pilihan
  if (/^(0|batal|cancel|keluar|exit|menu)$/i.test(trimmed)) {
    sm.reset(phone);
    return MENU_TEXT + '\n\n_Ketik angka 1–4 untuk memilih._';
  }

  const { state } = session;

  // ── IDLE — kontak pertama ──────────────────────────────────────────────────
  if (state === 'IDLE') {
    const intent = detectIntent(trimmed);
    // Pesan pertama sudah ada intent → langsung masuk flow
    if (intent && intent !== 'GREET') {
      return routeIntent(intent, phone);
    }
    // Sapaan atau tidak jelas → balas hangat, tunggu keperluan
    sm.setState(phone, 'MAIN_MENU');
    return GREETING_TEXT;
  }

  // ── MAIN_MENU — sudah sapa, tunggu intent ─────────────────────────────────
  if (state === 'MAIN_MENU') {
    const intent = detectIntent(trimmed);

    if (!intent || intent === 'GREET') {
      const retries = (session.data?.retries ?? 0) + 1;
      sm.setData(phone, { retries });

      if (retries >= 2) {
        // Setelah 2x tidak dimengerti → tampilkan menu angka sebagai fallback
        sm.setData(phone, { retries: 0 });
        return `Sepertinya saya belum bisa menangkap maksudnya. 😊\nBerikut layanan yang tersedia:\n\n${MENU_TEXT}\n\n_Ketik angka 1–4 untuk memilih._`;
      }
      return UNCLEAR_TEXT;
    }

    sm.setData(phone, { retries: 0 });
    return routeIntent(intent, phone);
  }

  // ── Active flows ───────────────────────────────────────────────────────────
  if (state.startsWith('REG_')) {
    return registration.handle(phone, trimmed, session);
  }
  if (state.startsWith('SCH_')) {
    return schedule.handle(phone, trimmed, session);
  }
  if (state === 'BED_STATUS') {
    return bedStatus.handle(phone, trimmed, session);
  }
  if (state.startsWith('QUEUE_')) {
    return queueCheck.handle(phone, trimmed, session);
  }

  // Fallback
  sm.reset(phone);
  return MENU_TEXT;
}

export { handleMessage, MENU_TEXT };