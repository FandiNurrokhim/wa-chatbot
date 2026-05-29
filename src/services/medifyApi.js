import axios from 'axios';
import fs from 'fs';
import path from 'path';
import config from '../config/index.js';

const LOG_DIR = path.resolve('logs');
const LOG_FILE = path.join(LOG_DIR, 'api.log');

function writeLog(entry) {
  try {
    if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });
    const line = JSON.stringify(entry) + '\n';
    fs.appendFileSync(LOG_FILE, line, 'utf8');
  } catch (_) {}
}

class MedifyAPI {
  constructor() {
    this.baseURL = config.medify.baseUrl;
    this.email = config.medify.email;
    this.password = config.medify.password;
    this.token = null;
    this.tokenExpiry = 0;
  }

  async authenticate() {
    const res = await axios.post(`${this.baseURL}/api/online/token`, {
      email: this.email,
      password: this.password,
    }, { headers: { 'Content-Type': 'application/json' } });

    if (res.data.status === 'Success') {
      this.token = res.data.data.token;
      // refresh 1 menit sebelum expired
      this.tokenExpiry = Date.now() + (res.data.data.expires_in * 1000) - 60000;
      return this.token;
    }
    throw new Error('Medify authentication failed');
  }

  async getToken() {
    if (!this.token || Date.now() >= this.tokenExpiry) {
      await this.authenticate();
    }
    return this.token;
  }

  async request(method, path, { params = {}, data = {} } = {}) {
    const token = await this.getToken();
    const ts = new Date().toISOString();
    const logEntry = { ts, method, path, params, body: data };

    try {
      const res = await axios({
        method,
        url: `${this.baseURL}${path}`,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        params,
        data,
        timeout: 15000,
      });
      writeLog({ ...logEntry, httpStatus: res.status, response: res.data });
      console.log(`[API] ${method} ${path} → ${res.status} ${res.data?.status ?? ''}`);
      return res.data;
    } catch (err) {
      if (err.response) {
        writeLog({ ...logEntry, httpStatus: err.response.status, response: err.response.data, error: true });
        console.error(`[API] ${method} ${path} → HTTP ${err.response.status}`, JSON.stringify(err.response.data));
        return err.response.data;
      }
      writeLog({ ...logEntry, error: err.message });
      console.error(`[API] ${method} ${path} → ERROR`, err.message);
      throw err;
    }
  }

  getClinics() {
    return this.request('GET', '/api/online/clinics');
  }

  getDoctors({ clinicId, doctorId } = {}) {
    const params = {};
    if (clinicId) params.clinic_id = clinicId;
    if (doctorId) params.dokter_id = doctorId;
    return this.request('GET', '/api/online/doctors', { params });
  }

  getSchedules(doctorId, clinicId) {
    const params = { dokter_id: doctorId };
    if (clinicId) params.poliklinik_id = clinicId;
    return this.request('GET', '/api/online/schedules', { params });
  }

  getScheduleByDate(tanggal, doctorId, clinicId) {
    const params = { tanggal };
    if (doctorId) params.dokter = doctorId;
    if (clinicId) params.poliklinik = clinicId;
    return this.request('GET', '/api/online/get-jadwal-by-tanggal', { params });
  }

  getPatientByNIK(nik) {
    return this.request('GET', '/api/online/data-pasien', { params: { nik } });
  }

  getPatientByRM(noRm) {
    return this.request('GET', `/api/online/data-pasien/${noRm}`);
  }

  createPatient(body) {
    return this.request('POST', '/api/online/pasien-create', { data: body });
  }

  getQuota(doctorId) {
    return this.request('GET', '/api/online/data-kuota-layanan', {
      params: { dokter_id: doctorId },
    });
  }

  createBooking(body) {
    return this.request('POST', '/api/online/booking-create', { data: body });
  }

  cancelBooking(transaksiId) {
    return this.request('POST', '/api/online/booking-cancel', {
      data: { transaksi_id: String(transaksiId) },
    });
  }

  getPatientBookings(noRm) {
    return this.request('GET', '/api/online/get-pendaftaran-pasien', {
      params: { no_rm: noRm },
    });
  }

  getBedAvailability() {
    return this.request('GET', '/api/online/ketersediaan-tempat-tidur');
  }

  getServiceQueue(clinicId, tanggal) {
    return this.request('GET', '/api/online/antrian-pelayanan', {
      params: { poliklinik_id: clinicId, tanggal },
    });
  }

  getDoctorLeave(tanggal, doctorId) {
    const params = { tanggal };
    if (doctorId) params.dokter_id = doctorId;
    return this.request('GET', '/api/online/get-jadwal-dokter-cuti', { params });
  }

  getInsuranceList(pasienId) {
    return this.request('GET', '/api/online/get-list-asuransi', {
      params: { pasien_id: pasienId },
    });
  }
}

export default new MedifyAPI();
