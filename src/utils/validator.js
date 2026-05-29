function isValidNIK(nik) {
  return /^\d{16}$/.test(nik.replace(/\s/g, ''));
}

function isValidPhone(phone) {
  const clean = phone.replace(/[\s\-+]/g, '');
  return /^(08|628)\d{8,12}$/.test(clean);
}

function normalizePhone(phone) {
  const clean = phone.replace(/[\s\-+]/g, '');
  if (clean.startsWith('08')) return '62' + clean.slice(1);
  if (clean.startsWith('628')) return clean;
  return clean;
}

function isValidDate(ymd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const d = new Date(ymd);
  return !isNaN(d.getTime()) && d < new Date();
}

function isNumber(str) {
  return /^\d+$/.test(str.trim());
}

function pickFromList(text, list) {
  if (!list || list.length === 0) return null;
  const n = parseInt(text.trim());
  if (isNaN(n) || n < 1 || n > list.length) return null;
  return list[n - 1];
}

export { isValidNIK, isValidPhone, normalizePhone, isValidDate, isNumber, pickFromList };
