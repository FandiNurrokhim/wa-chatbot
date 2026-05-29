import sm from '../bot/stateManager.js';
import api from '../services/medifyApi.js';
import { formatBedWard } from '../utils/formatter.js';

async function startFlow(phone) {
  try {
    const result = await api.getBedAvailability();

    if (!result || result.status !== 'Success') {
      sm.reset(phone);
      return '❌ Gagal memuat data ketersediaan kamar.';
    }

    const wards = (result.data || []).filter(w => w.total_kapasitas_bed > 0);

    if (wards.length === 0) {
      sm.reset(phone);
      return '⚠️ Tidak ada data kamar tersedia saat ini.';
    }

    // Summary header
    let totalKosong = 0;
    let totalKapasitas = 0;
    for (const w of wards) {
      for (const d of w.data || []) {
        totalKosong += d.bed_kosong || 0;
        totalKapasitas += d.bed_kapasitas || 0;
      }
    }

    const lines = wards.map(w => formatBedWard(w));
    sm.reset(phone);

    return (
      '🛏️ *Ketersediaan Kamar Rawat Inap*\n' +
      `📊 Total: *${totalKosong}* kosong dari *${totalKapasitas}* kapasitas\n\n` +
      lines.join('\n\n') +
      '\n\n_Data realtime. Ketik *menu* untuk layanan lain._'
    );
  } catch (err) {
    console.error('[BED]', err.message);
    sm.reset(phone);
    return '⚠️ Terjadi kesalahan. Ketik *menu* untuk kembali.';
  }
}

async function handle(phone, text, session) {
  return startFlow(phone);
}

export { startFlow, handle };
