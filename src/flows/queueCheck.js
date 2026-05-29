import sm from '../bot/stateManager.js';
import api from '../services/medifyApi.js';
import { formatDateID } from '../utils/dateHelper.js';

function startFlow(phone) {
  sm.setState(phone, 'QUEUE_INPUT');
  return (
    '🔢 *Cek Pendaftaran / Antrian*\n\n' +
    'Masukkan *No. RM* pasien:\n' +
    '_(Contoh: 000053 atau 53)_'
  );
}

async function handle(phone, text, session) {
  const { state } = session;

  if (state === 'QUEUE_INPUT') {
    return handleInput(phone, text);
  }
  sm.reset(phone);
  return 'Ketik *menu* untuk kembali.';
}

async function handleInput(phone, text) {
  const query = text.trim();

  try {
    const result = await api.getPatientBookings(query);

    if (!result || result.status !== 'Success' || !result.data || result.data.length === 0) {
      return (
        '❌ Tidak ditemukan data pendaftaran untuk *' + query + '*.\n\n' +
        'Pastikan No. RM benar, atau ketik *0* untuk kembali ke menu.'
      );
    }

    const bookings = result.data;
    const statusLabel = {
      '-1': '🔴 Dibatalkan',
      '0': '🟡 Belum Checkin',
      '1': '🟢 Sudah Terdaftar',
      '2': '🔵 Sedang Dilayani',
      '3': '⚪ Menunggu',
    };

    const lines = bookings.slice(0, 10).map((b, i) => {
      const status = statusLabel[String(b.status)] || `Status: ${b.status}`;
      const tanggal = b.waktu_estimasi ? b.waktu_estimasi.split(' ')[0] : '-';
      const jam = b.waktu_estimasi ? b.waktu_estimasi.split(' ')[1] || '' : '';
      return (
        `${i + 1}. *${b.nomor_antrian || '-'}*\n` +
        `   ${b.dokter_nama} – ${b.poliklinik_nama}\n` +
        `   📅 ${tanggal} ${jam}\n` +
        `   💳 ${b.asuransi_nama || 'Tunai'}\n` +
        `   ${status}`
      );
    });

    const more = bookings.length > 10 ? `\n\n_...dan ${bookings.length - 10} pendaftaran lainnya_` : '';

    sm.reset(phone);
    return (
      `📋 *Riwayat Pendaftaran: ${bookings[0].pasien_nama}*\n` +
      `No. RM: ${query}\n\n` +
      lines.join('\n\n') + more +
      '\n\n_Ketik *menu* untuk layanan lain._'
    );
  } catch (err) {
    console.error('[QUEUE]', err.message);
    sm.reset(phone);
    return '⚠️ Terjadi kesalahan. Ketik *menu* untuk kembali.';
  }
}

export { startFlow, handle };
