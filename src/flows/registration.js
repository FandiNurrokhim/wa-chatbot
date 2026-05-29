import sm from '../bot/stateManager.js';
import api from '../services/medifyApi.js';
import { getAvailableDates, getDayKey, parseUserDate } from '../utils/dateHelper.js';
import { pickFromList, isValidNIK, isValidDate } from '../utils/validator.js';
import { numberedList, formatPatient, formatBookingResult } from '../utils/formatter.js';

// ─── Entry points ────────────────────────────────────────────────────────────

function startRegistration(phone) {
  sm.setState(phone, 'REG_PATIENT_TYPE');
  return (
    '📋 *Pendaftaran Rawat Jalan*\n\n' +
    'Apakah Anda pasien lama atau baru?\n\n' +
    '1️⃣ Pasien Lama (punya No. RM / NIK)\n' +
    '2️⃣ Pasien Baru\n\n' +
    '_Ketik 0 kapan saja untuk membatalkan_'
  );
}

// ─── Master handler ───────────────────────────────────────────────────────────

async function handle(phone, text, session) {
  const { state } = session;
  try {
    switch (state) {
      case 'REG_PATIENT_TYPE':    return handlePatientType(phone, text);
      case 'REG_EXISTING_SEARCH': return handleExistingSearch(phone, text);
      case 'REG_PATIENT_CONFIRM': return handlePatientConfirm(phone, text, session.data);
      case 'REG_NEW_FORM':        return handleNewForm(phone, text);
      case 'REG_NEW_FORM_CONFIRM': return handleNewFormConfirm(phone, text, session.data);
      case 'REG_SELECT_CLINIC':   return handleSelectClinic(phone, text, session.data);
      case 'REG_SELECT_DOCTOR':   return handleSelectDoctor(phone, text, session.data);
      case 'REG_SELECT_DATE':     return handleSelectDate(phone, text, session.data);
      case 'REG_SELECT_SLOT':     return handleSelectSlot(phone, text, session.data);
      case 'REG_SELECT_PAYMENT':  return handleSelectPayment(phone, text, session.data);
      case 'REG_CONFIRM':         return handleConfirm(phone, text, session.data);
      default:
        sm.reset(phone);
        return '⚠️ Sesi tidak dikenal. Ketik *menu* untuk mulai ulang.';
    }
  } catch (err) {
    console.error(`[REG][${state}][${phone}]`, err.message);
    return '⚠️ Terjadi kesalahan, silakan coba lagi atau ketik *0* untuk batal.';
  }
}

// ─── Step handlers ────────────────────────────────────────────────────────────

function handlePatientType(phone, text) {
  if (text === '1') {
    sm.setState(phone, 'REG_EXISTING_SEARCH');
    return '🔍 Masukkan *No. RM* atau *NIK* (16 digit) pasien:';
  }
  if (text === '2') {
    sm.setState(phone, 'REG_NEW_FORM');
    return (
      '📝 *Isi Data Pasien Baru*\n\n' +
      'Copy template di bawah, isi semua kolom, lalu kirim dalam *satu pesan*:\n\n' +
      '```\n' +
      'Nama: \n' +
      'NIK: \n' +
      'Tempat Lahir: \n' +
      'Tgl Lahir: \n' +
      'Kelamin: \n' +
      'Alamat: \n' +
      'No HP: \n' +
      'No Asuransi: (opsional, isi jika ada)\n' +
      '```\n\n' +
      '_Contoh pengisian:_\n' +
      'Nama: Budi Santoso\n' +
      'NIK: 3201285409740001\n' +
      'Tempat Lahir: Jakarta\n' +
      'Tgl Lahir: 05-03-1990\n' +
      'Kelamin: L\n' +
      'Alamat: Jl. Merdeka No.1, Bogor\n' +
      'No HP: 08123456789\n' +
      'No Asuransi: 000927551\n\n' +
      '_Ketik 0 untuk batal_'
    );
  }
  return '❗ Pilih 1 (Pasien Lama) atau 2 (Pasien Baru):';
}

/**
 * Accepts both "Nama: ..." and "nama ..." formats.
 */
function parseFormFields(text) {
  const lines = text.split(/\r?\n/);
  const fields = {};

  const keyMap = {
    nama: 'nama_pasien',
    nik: 'nik',
    'tempat lahir': 'tempat_lahir',
    'tgl lahir': 'tanggal_lahir',
    'tanggal lahir': 'tanggal_lahir',
    kelamin: 'gender',
    'jenis kelamin': 'gender',
    alamat: 'alamat',
    'no hp': 'phone',
    'nomor hp': 'phone',
    hp: 'phone',
    telepon: 'phone',
    'no asuransi': 'no_asuransi',
    'nomor asuransi': 'no_asuransi',
    asuransi: 'no_asuransi',
    bpjs: 'no_asuransi',
    'no bpjs': 'no_asuransi',
  };

  for (const line of lines) {
    // Match "Key: Value" atau "Key Value" patterns
    const match = line.match(/^([^:：]+)[：:](.+)$/);
    if (!match) continue;

    const rawKey = match[1].trim().toLowerCase();
    const value = match[2].trim();

    const fieldKey = keyMap[rawKey];
    if (fieldKey && !fields[fieldKey]) {
      fields[fieldKey] = value;
    }
  }

  return fields;
}

function handleNewForm(phone, text) {
  const fields = parseFormFields(text);
  const errors = [];

  // Validate required fields
  if (!fields.nama_pasien || fields.nama_pasien.length < 2) errors.push('• *Nama* tidak valid');
  if (!fields.nik || !/^\d{16}$/.test(fields.nik.replace(/\s/g, ''))) errors.push('• *NIK* harus 16 digit angka');
  if (!fields.tempat_lahir || fields.tempat_lahir.length < 2) errors.push('• *Tempat Lahir* tidak valid');

  const tglInput = fields.tanggal_lahir || '';
  const ymd = parseUserDate(tglInput);
  if (!ymd || !isValidDate(ymd)) errors.push('• *Tgl Lahir* format tidak valid (gunakan DD-MM-YYYY, misal: 05-03-1990)');

  const kelamin = (fields.gender || '').toLowerCase().trim();
  const genderVal = /^(l|1|lak|laki|pria|pri|cowok|cow|male|man|m|lk)/.test(kelamin) ? 1
    : /^(p|2|per|pere|perem|wanita|wan|cewek|cew|female|woman|pr)/.test(kelamin) ? 2 : null;
  if (!genderVal) errors.push('• *Kelamin* isi L (laki-laki) atau P (perempuan)');

  if (!fields.alamat || fields.alamat.length < 5) errors.push('• *Alamat* terlalu pendek');

  const hp = (fields.phone || '').replace(/[\s\-+]/g, '');
  if (!/^(08|628)\d{8,12}$/.test(hp)) errors.push('• *No HP* format tidak valid (contoh: 08123456789)');

  if (errors.length > 0) {
    return (
      '❌ *Data belum lengkap atau tidak valid:*\n' +
      errors.join('\n') +
      '\n\nSilakan kirim ulang form dengan data yang benar.\n' +
      '_Ketik 0 untuk batal._'
    );
  }

  // Store parsed + normalized data, show confirmation
  const parsedData = {
    nama_pasien: fields.nama_pasien,
    nik: fields.nik.replace(/\s/g, ''),
    tempat_lahir: fields.tempat_lahir,
    tanggal_lahir: ymd,
    gender: genderVal,
    alamat: fields.alamat,
    phone: hp,
    no_asuransi: (fields.no_asuransi || '').replace(/\s/g, ''),
  };

  sm.setState(phone, 'REG_NEW_FORM_CONFIRM', parsedData);

  const genderLabel = genderVal === 1 ? 'Laki-laki' : 'Perempuan';
  return (
    '✅ *Konfirmasi Data Pasien Baru:*\n\n' +
    `👤 Nama          : ${parsedData.nama_pasien}\n` +
    `🪪 NIK            : ${parsedData.nik}\n` +
    `🏙️ Tempat Lahir : ${parsedData.tempat_lahir}\n` +
    `🎂 Tgl Lahir      : ${parsedData.tanggal_lahir}\n` +
    `⚧️ Kelamin        : ${genderLabel}\n` +
    `🏠 Alamat         : ${parsedData.alamat}\n` +
    `📱 No HP          : ${parsedData.phone}\n` +
    (parsedData.no_asuransi ? `🏥 No Asuransi   : ${parsedData.no_asuransi}\n` : '') +
    '\n1️⃣ Data benar, lanjutkan\n' +
    '2️⃣ Isi ulang data\n' +
    '0️⃣ Batal'
  );
}

async function handleNewFormConfirm(phone, text) {
  if (text === '2') {
    sm.setState(phone, 'REG_NEW_FORM');
    return (
      '📝 Silakan isi ulang data pasien:\n\n' +
      'Nama: \n' +
      'NIK: \n' +
      'Tempat Lahir: \n' +
      'Tgl Lahir: \n' +
      'Kelamin: \n' +
      'Alamat: \n' +
      'No HP: \n' +
      'No Asuransi: (opsional)'
    );
  }
  if (text !== '1') {
    return '❗ Pilih 1 (Lanjutkan), 2 (Isi Ulang), atau 0 (Batal):';
  }

  const session = sm.get(phone);
  const d = session.data;

  const result = await api.createPatient({
    nik: d.nik,
    nama_pasien: d.nama_pasien,
    tempat_lahir: d.tempat_lahir,
    tanggal_lahir: d.tanggal_lahir,
    gender: d.gender,
    alamat: d.alamat,
    phone: d.phone,
    no_asuransi: d.no_asuransi || '',
  });

  if (result && result.status === 'Success') {
    const p = result.data;
    sm.setData(phone, {
      patient: {
        id: p.id,
        name: p.nama_pasien,
        no_rm: p.no_rm || String(p.id).padStart(6, '0'),
        no_identitas: p.nik,
        gender: p.gender,
        date_of_birth: p.tanggal_lahir,
        address: p.alamat,
        usia: '-',
      },
    });
    return showClinics(phone, session.data);
  }

  const msg = result?.message || 'Gagal mendaftarkan pasien.';
  return `❌ ${msg}\n\nKetik *0* untuk batal atau coba ulang.`;
}

async function handleExistingSearch(phone, text) {
  const query = text.trim();
  let result;

  if (/^\d{16}$/.test(query)) {
    result = await api.getPatientByNIK(query);
  } else {
    const noRm = query.replace(/^0+/, '').padStart(6, '0');
    result = await api.getPatientByRM(query) || await api.getPatientByRM(noRm);
  }

  if (result && result.status === 'Success' && result.data) {
    const patient = result.data;
    sm.setState(phone, 'REG_PATIENT_CONFIRM', { patient });
    return (
      '✅ *Pasien ditemukan:*\n\n' +
      formatPatient(patient) +
      '\n\nApakah ini pasien yang benar?\n1️⃣ Ya, lanjutkan\n2️⃣ Cari ulang'
    );
  }

  return (
    '❌ Pasien tidak ditemukan.\n\n' +
    'Coba masukkan ulang No. RM atau NIK.\n' +
    '_Atau ketik *0* untuk kembali ke menu._'
  );
}

function handlePatientConfirm(phone, text, data) {
  if (text === '1') return showClinics(phone, data);
  if (text === '2') {
    sm.setState(phone, 'REG_EXISTING_SEARCH');
    return '🔍 Masukkan kembali *No. RM* atau *NIK* pasien:';
  }
  return '❗ Pilih 1 (Lanjutkan) atau 2 (Cari ulang):';
}

// ─── Poli / Dokter / Tanggal / Kuota / Metode Pembayaran ─────────────────────────────────

async function showClinics(phone, data) {
  const result = await api.getClinics();
  if (!result || result.status !== 'Success') {
    return '❌ Gagal memuat daftar poliklinik. Coba lagi.';
  }

  const clinics = (result.data || []).filter(c => c.dokter > 0);
  sm.setState(phone, 'REG_SELECT_CLINIC', { ...data, clinicList: clinics });

  return (
    '🏥 *Pilih Poliklinik:*\n\n' +
    numberedList(clinics, c => c.nama) +
    '\n\nKetik nomor pilihan Anda:'
  );
}

async function handleSelectClinic(phone, text, data) {
  const clinic = pickFromList(text, data.clinicList);
  if (!clinic) {
    return `❗ Pilih nomor 1–${data.clinicList.length}:`;
  }

  const result = await api.getDoctors({ clinicId: clinic.id });
  if (!result || result.status !== 'Success') {
    return '❌ Gagal memuat daftar dokter. Coba lagi.';
  }

  // Filter: hanya dokter yang punya jadwal
  const doctors = (result.data || []).filter(
    d => d.jadwal_dokter && d.jadwal_dokter.length > 0
  );

  if (doctors.length === 0) {
    return `⚠️ Tidak ada dokter dengan jadwal di *${clinic.nama}*.\n\nKetik *0* untuk kembali ke menu.`;
  }

  sm.setState(phone, 'REG_SELECT_DOCTOR', { clinic, doctorList: doctors });

  const list = numberedList(doctors, d => d.dokter.nama);
  return (
    `👨‍⚕️ *Dokter di ${clinic.nama}:*\n\n` + list +
    '\n\nKetik nomor pilihan Anda:'
  );
}

async function handleSelectDoctor(phone, text, data) {
  const entry = pickFromList(text, data.doctorList);
  if (!entry) return `❗ Pilih nomor 1–${data.doctorList.length}:`;

  const doctor = entry.dokter;

  // Get jadwal dokter seminggu
  const result = await api.getSchedules(doctor.id, data.clinic.id);
  if (!result || result.status !== 'Success' || !result.data || result.data.length === 0) {
    return `⚠️ Jadwal dokter *${doctor.nama}* tidak tersedia.\n\nKetik *0* untuk kembali.`;
  }

  const jadwal = result.data[0].jadwal;
  const availableDates = getAvailableDates(jadwal, 14);

  if (availableDates.length === 0) {
    return `⚠️ Tidak ada tanggal tersedia dalam 14 hari ke depan untuk *${doctor.nama}*.\n\nKetik *0* untuk kembali.`;
  }

  sm.setState(phone, 'REG_SELECT_DATE', { doctor, jadwal, availableDates });

  const list = numberedList(availableDates, d => `${d.dayLabel}, ${d.displayDate}`);
  return (
    `📅 *Tanggal tersedia (${doctor.nama}):*\n\n` + list +
    '\n\nKetik nomor tanggal yang diinginkan:'
  );
}

async function handleSelectDate(phone, text, data) {
  const dateItem = pickFromList(text, data.availableDates);
  if (!dateItem) return `❗ Pilih nomor 1–${data.availableDates.length}:`;

  // Fetch jadwal dokter berdasarkan rentang waktu
  const result = await api.getScheduleByDate(dateItem.ymd, data.doctor.id);
  let slots = dateItem.slots;

  if (result && result.status === 'Success' && result.data) {
    // Cari dokter di hari yang dipilih
    for (const poli of result.data.poliklinik || []) {
      for (const doc of poli.dokter || []) {
        if (String(doc.dokter_id) === String(data.doctor.id)) {
          slots = doc.jadwal.map(j => ({
            id: j.jadwal_id,
            jam: `${j.jam_buka} – ${j.jam_tutup}`,
            jam_buka: j.jam_buka,
            jam_tutup: j.jam_tutup,
            sisa_kuota: j.sisa_kuota || {},
          }));
          break;
        }
      }
    }
  } else {
    // Fallback: map mingguan ke format yang sama
    slots = slots.map(s => ({
      id: s.id,
      jam: s.jam,
      jam_buka: s.jam.split(' - ')[0],
      jam_tutup: s.jam.split(' - ')[1],
      sisa_kuota: {},
    }));
  }

  if (slots.length === 0) {
    return `⚠️ Tidak ada slot tersedia pada tanggal ini.\n\nKetik *0* untuk kembali.`;
  }

  sm.setState(phone, 'REG_SELECT_SLOT', { selectedDate: dateItem, slotList: slots });

  const list = numberedList(slots, s => {
    const bpjs = s.sisa_kuota.bpjs !== undefined ? `BPJS: ${s.sisa_kuota.bpjs}` : '';
    const umum = s.sisa_kuota.non_bpjs !== undefined ? `Umum: ${s.sisa_kuota.non_bpjs}` : '';
    const quota = [bpjs, umum].filter(Boolean).join(' | ');
    return `${s.jam}${quota ? ` (${quota})` : ''}`;
  });

  return (
    `⏰ *Pilih Jam Praktek (${dateItem.dayLabel}, ${dateItem.displayDate}):*\n\n` + list +
    '\n\nKetik nomor pilihan Anda:'
  );
}

async function handleSelectSlot(phone, text, data) {
  const slot = pickFromList(text, data.slotList);
  if (!slot) return `❗ Pilih nomor 1–${data.slotList.length}:`;

  // Fetch metode pembayaran dari api
  const quotaResult = await api.getQuota(data.doctor.id);
  let paymentOptions = [];

  if (quotaResult && quotaResult.status === 'Success' && quotaResult.data) {
    const dayKey = getDayKey(data.selectedDate.ymd);
    const dayQuotas = (quotaResult.data.kuota || {})[dayKey] || {};

    // Map metode pembayaran dari api
    const seen = new Set();
    const addOption = (label, bayarId) => {
      if (!seen.has(bayarId)) {
        seen.add(bayarId);
        paymentOptions.push({ label, bayar_id: bayarId });
      }
    };

    for (const q of (dayQuotas.batas_kuota_bpjs || [])) {
      const label = q.jenis_bayar === 'bpjs' ? 'BPJS Kesehatan'
        : q.perusahaan_tipe?.nama ? `BPJS - ${q.perusahaan_tipe.nama}`
        : 'BPJS Kesehatan';
      addOption(label, q.id || q.pembayaran_perusahaan_tipe || 22);
    }
    for (const q of (dayQuotas.batas_kuota_non_bpjs || [])) {
      const label = q.jenis_bayar === 'asuransi'
        ? (q.perusahaan_tipe?.nama ? `Asuransi - ${q.perusahaan_tipe.nama}` : 'Asuransi / Non-BPJS')
        : q.jenis_bayar === 'umum' ? 'Umum / Tunai'
        : q.perusahaan_tipe?.nama ? `Asuransi - ${q.perusahaan_tipe.nama}`
        : 'Umum / Tunai';
      addOption(label, q.id || q.pembayaran_perusahaan_tipe || 1);
    }
  }

  // Fallback if quota API returns nothing
  if (paymentOptions.length === 0) {
    paymentOptions = [
      { label: 'BPJS Kesehatan', bayar_id: 22 },
      { label: 'Umum / Tunai', bayar_id: 1 },
    ];
  }

  sm.setState(phone, 'REG_SELECT_PAYMENT', { selectedSlot: slot, paymentOptions });

  const list = numberedList(paymentOptions, p => p.label);
  return '💳 *Pilih Metode Pembayaran:*\n\n' + list + '\n\nKetik nomor pilihan:';
}

function handleSelectPayment(phone, text, data) {
  const payment = pickFromList(text, data.paymentOptions);
  if (!payment) return `❗ Pilih nomor 1–${data.paymentOptions.length}:`;

  sm.setState(phone, 'REG_CONFIRM', { selectedPayment: payment });

  const { patient, clinic, doctor, selectedDate, selectedSlot } = data;
  return (
    '📋 *Konfirmasi Pendaftaran*\n\n' +
    `👤 Pasien    : ${patient.name}\n` +
    `📋 No. RM   : ${patient.no_rm}\n` +
    `🏥 Poliklinik: ${clinic.nama}\n` +
    `👨‍⚕️ Dokter    : ${doctor.nama}\n` +
    `📅 Tanggal  : ${selectedDate.dayLabel}, ${selectedDate.displayDate}\n` +
    `⏰ Jam      : ${selectedSlot.jam}\n` +
    `💳 Pembayaran: ${payment.label}\n\n` +
    '1️⃣ *Konfirmasi & Daftar*\n' +
    '2️⃣ Ubah pilihan (mulai ulang)\n' +
    '0️⃣ Batal'
  );
}

async function handleConfirm(phone, text, data) {
  if (text === '2') {
    return showClinics(phone, data);
  }
  if (text !== '1') {
    return '❗ Pilih 1 (Konfirmasi), 2 (Ubah), atau 0 (Batal):';
  }

  const { patient, clinic, doctor, selectedDate, selectedSlot, selectedPayment } = data;

  const body = {
    pasien_id: String(patient.id),
    dokter_id: String(doctor.id),
    poliklinik_id: String(clinic.id),
    dokter_jadwal_id: String(selectedSlot.id),
    bayar_id: selectedPayment.bayar_id,
    tanggal_pemesanan: selectedDate.ymd,
  };

  const result = await api.createBooking(body);

  sm.reset(phone);

  if (result && (result.status === 'Success' || result.code === 200)) {
    const bookingData = result.data || result;
    return formatBookingResult(bookingData, patient, clinic, doctor, selectedDate, selectedSlot, selectedPayment);
  }

  const msg = result && result.message ? result.message : 'Gagal membuat pendaftaran.';
  return `❌ ${msg}\n\nSilakan coba lagi atau hubungi petugas.\nKetik *menu* untuk kembali.`;
}

// ─── Prompt helpers ───────────────────────────────────────────────────────────

const askNIK        = () => '🪪 Masukkan *NIK* (16 digit):';
const askDOB        = () => '🎂 Masukkan *tanggal lahir* (format DD-MM-YYYY):\nContoh: 05-03-1990';
const askPhone      = () => '📱 Masukkan *nomor HP* (aktif WhatsApp):\nContoh: 08123456789';

export { startRegistration, handle };
