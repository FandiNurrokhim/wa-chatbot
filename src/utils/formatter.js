function numberedList(items, labelFn) {
  return items.map((item, i) => `${i + 1}. ${labelFn(item)}`).join('\n');
}

function formatPatient(p) {
  const gender = p.gender === 1 ? 'Laki-laki' : 'Perempuan';
  return [
    `👤 *${p.name}*`,
    `📋 No. RM  : ${p.no_rm}`,
    `🪪 NIK      : ${p.no_identitas || '-'}`,
    `⚧️ Jenis Kelamin: ${gender}`,
    `🎂 Tgl Lahir: ${p.date_of_birth || '-'} (${p.usia || '-'})`,
    `🏠 Alamat   : ${p.address || '-'}`,
  ].join('\n');
}

function formatBedWard(ward) {
  const rows = (ward.data || []).map(d =>
    `   • Kelas ${d.kelas}: ${d.bed_kosong}/${d.bed_kapasitas} kosong`
  ).join('\n');
  return `🏥 *${ward.nama}*\n   Kapasitas: ${ward.total_kapasitas_bed} bed\n${rows || '   Tidak ada data'}`;
}

function formatBookingResult(bookingData, patient, clinic, doctor, date, slot, payment) {
  return [
    '✅ *Pendaftaran Berhasil!*',
    '',
    `📋 *Ringkasan Pendaftaran*`,
    `Pasien   : ${patient.name}`,
    `No. RM   : ${patient.no_rm}`,
    `Poliklinik: ${clinic.nama}`,
    `Dokter   : ${doctor.nama}`,
    `Tanggal  : ${date.displayDate} (${date.dayLabel})`,
    `Jam      : ${slot.jam_buka} – ${slot.jam_tutup}`,
    `Pembayaran: ${payment.label}`,
    '',
    `🎟️ *Nomor Antrian:* ${bookingData.nomor_antrian || bookingData.no_antrian || '-'}`,
    `🔖 *Kode Booking:* ${bookingData.id || '-'}`,
    '',
    '⏰ Harap hadir 30 menit sebelum jam praktek.',
    'Ketik *menu* untuk layanan lainnya.',
  ].join('\n');
}

export { numberedList, formatPatient, formatBedWard, formatBookingResult };
