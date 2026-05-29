import sm from '../bot/stateManager.js';
import api from '../services/medifyApi.js';
import { pickFromList } from '../utils/validator.js';
import { numberedList } from '../utils/formatter.js';
import { getAvailableDates } from '../utils/dateHelper.js';

function startFlow(phone) {
  // State already set to SCH_SELECT_CLINIC by messageHandler
  return showClinics(phone);
}

async function showClinics(phone) {
  const result = await api.getClinics();
  if (!result || result.status !== 'Success') {
    sm.reset(phone);
    return '❌ Gagal memuat daftar poliklinik.';
  }

  const clinics = (result.data || []).filter(c => c.dokter > 0);
  sm.setState(phone, 'SCH_SELECT_CLINIC', { schClinicList: clinics });

  return (
    '📅 *Cek Jadwal Dokter*\n\n' +
    '🏥 Pilih Poliklinik:\n\n' +
    numberedList(clinics, c => c.nama) +
    '\n\nKetik nomor pilihan:'
  );
}

async function handle(phone, text, session) {
  const { state, data } = session;
  try {
    if (state === 'SCH_SELECT_CLINIC')  return handleSelectClinic(phone, text, data);
    if (state === 'SCH_SELECT_DOCTOR')  return handleSelectDoctor(phone, text, data);
    if (state === 'SCH_SHOW_SCHEDULE')  return handleShowSchedule(phone, text, data);
  } catch (err) {
    console.error('[SCH]', err.message);
    sm.reset(phone);
    return '⚠️ Terjadi kesalahan. Ketik *menu* untuk kembali.';
  }
  sm.reset(phone);
  return '⚠️ Sesi tidak valid. Ketik *menu*.';
}

async function handleSelectClinic(phone, text, data) {
  if (!data.schClinicList) {
    sm.reset(phone);
    return '⚠️ Sesi tidak valid. Ketik *menu* untuk memulai ulang.';
  }
  const clinic = pickFromList(text, data.schClinicList);
  if (!clinic) return `❗ Pilih nomor 1–${data.schClinicList.length}:`;

  const result = await api.getDoctors({ clinicId: clinic.id });
  if (!result || result.status !== 'Success') return '❌ Gagal memuat dokter.';

  const doctors = (result.data || []).filter(d => d.jadwal_dokter && d.jadwal_dokter.length > 0);
  if (doctors.length === 0) {
    return `⚠️ Tidak ada dokter dengan jadwal di *${clinic.nama}*.\nKetik *0* untuk kembali.`;
  }

  sm.setState(phone, 'SCH_SELECT_DOCTOR', { schClinic: clinic, schDoctorList: doctors });

  return (
    `👨‍⚕️ *Dokter di ${clinic.nama}:*\n\n` +
    numberedList(doctors, d => d.dokter.nama) +
    '\n\nKetik nomor untuk melihat jadwal:'
  );
}

async function handleSelectDoctor(phone, text, data) {
  if (!data.schDoctorList) {
    sm.reset(phone);
    return '⚠️ Sesi tidak valid. Ketik *menu* untuk memulai ulang.';
  }
  const entry = pickFromList(text, data.schDoctorList);
  if (!entry) return `❗ Pilih nomor 1–${data.schDoctorList.length}:`;

  const doctor = entry.dokter;
  const result = await api.getSchedules(doctor.id, data.schClinic.id);

  if (!result || result.status !== 'Success' || !result.data || result.data.length === 0) {
    return `⚠️ Jadwal *${doctor.nama}* tidak tersedia.`;
  }

  const jadwal = result.data[0].jadwal;
  const days = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'];
  const dayLabels = { senin: 'Senin', selasa: 'Selasa', rabu: 'Rabu', kamis: 'Kamis',
                      jumat: 'Jumat', sabtu: 'Sabtu', minggu: 'Minggu' };

  let lines = [];
  for (const d of days) {
    if (jadwal[d] && jadwal[d].text) {
      lines.push(`• *${dayLabels[d]}*: ${jadwal[d].text}`);
    }
  }

  // Show next 7 available dates
  const upcoming = getAvailableDates(jadwal, 7);
  const upcomingTxt = upcoming.length > 0
    ? '\n\n📅 *7 Hari Ke Depan:*\n' + upcoming.map(d => `• ${d.dayLabel}, ${d.displayDate}`).join('\n')
    : '';

  sm.setState(phone, 'SCH_SHOW_SCHEDULE', { schDoctor: doctor });

  return (
    `📅 *Jadwal ${doctor.nama}*\n` +
    `🏥 ${data.schClinic.nama}\n\n` +
    (lines.length ? lines.join('\n') : 'Tidak ada jadwal tersedia') +
    upcomingTxt +
    '\n\n1️⃣ Cek dokter lain\n0️⃣ Kembali ke menu'
  );
}

function handleShowSchedule(phone, text, data) {
  if (text === '1') {
    sm.setState(phone, 'SCH_SELECT_CLINIC');
    return showClinics(phone);
  }
  sm.reset(phone);
  return 'Kembali ke menu. Ketik *menu* untuk pilihan lain.';
}

export { startFlow, handle };
