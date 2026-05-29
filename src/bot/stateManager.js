import config from '../config/index.js';

const sessions = new Map();

class StateManager {
  _create(phone) {
    const session = { phone, state: 'IDLE', data: {}, lastActivity: Date.now() };
    sessions.set(phone, session);
    return session;
  }

  get(phone) {
    const s = sessions.get(phone);
    if (!s) return null;
    if (Date.now() - s.lastActivity > config.bot.sessionTimeoutMs) {
      sessions.delete(phone);
      return null;
    }
    return s;
  }

  getOrCreate(phone) {
    return this.get(phone) || this._create(phone);
  }

  setState(phone, state, mergeData = {}) {
    const s = sessions.get(phone);
    if (!s) return;
    s.state = state;
    Object.assign(s.data, mergeData);
    s.lastActivity = Date.now();
  }

  setData(phone, mergeData) {
    const s = sessions.get(phone);
    if (!s) return;
    Object.assign(s.data, mergeData);
    s.lastActivity = Date.now();
  }

  reset(phone) {
    const s = sessions.get(phone);
    if (!s) return;
    s.state = 'IDLE';
    s.data = {};
    s.lastActivity = Date.now();
  }
}

export default new StateManager();
