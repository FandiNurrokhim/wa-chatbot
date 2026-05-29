const DAY_KEYS = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
const DAY_LABELS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function toYMD(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateID(ymd) {
  const [y, m, d] = ymd.split('-');
  return `${parseInt(d)} ${MONTHS_ID[parseInt(m) - 1]} ${y}`;
}

function getDayKey(ymd) {
  return DAY_KEYS[new Date(ymd).getDay()];
}

function getDayLabel(ymd) {
  return DAY_LABELS[new Date(ymd).getDay()];
}

/**
 * Returns next N days (starting tomorrow) that match the doctor's weekly schedule.
 * @param {object} jadwal - schedule object with keys: senin, selasa, etc.
 * @param {number} daysAhead - max days to look ahead
 */
function getAvailableDates(jadwal, daysAhead = 14) {
  const results = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 1; i <= daysAhead; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const key = DAY_KEYS[d.getDay()];

    if (jadwal[key] && jadwal[key].data && jadwal[key].data.length > 0) {
      results.push({
        ymd: toYMD(d),
        dayLabel: DAY_LABELS[d.getDay()],
        displayDate: formatDateID(toYMD(d)),
        slots: jadwal[key].data,
      });
    }
  }
  return results;
}

/**
 * Parse user date input: DD-MM-YYYY or YYYY-MM-DD
 */
function parseUserDate(input) {
  const stripped = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(stripped)) return stripped;
  if (/^\d{2}-\d{2}-\d{4}$/.test(stripped)) {
    const [d, m, y] = stripped.split('-');
    return `${y}-${m}-${d}`;
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(stripped)) {
    const [d, m, y] = stripped.split('/');
    return `${y}-${m}-${d}`;
  }
  return null;
}

function todayYMD() {
  return toYMD(new Date());
}

export {
  toYMD, formatDateID, getDayKey, getDayLabel,
  getAvailableDates, parseUserDate, todayYMD,
};
