import {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  makeInMemoryStore,
  isJidBroadcast,
  isLidUser,
  jidNormalizedUser,
  Browsers,
} from "@whiskeysockets/baileys";

import pino from "pino";
import qrcode from "qrcode-terminal";
import { handleMessage } from "./messageHandler.js";

const AUTH_DIR = "./auth_info_baileys";
const logger = pino({ level: "silent" });

let sock = null;
let isReconnecting = false;

// In-memory store: resolves LID <-> phone JID via contacts map
const store = makeInMemoryStore({ logger });

function destroySocket() {
  if (!sock) return;
  try {
    sock.ev.removeAllListeners();
    sock.ws?.close?.();
  } catch (_) {}
  sock = null;
}

function extractText(message) {
  const msg = message?.message;
  if (!msg) return null;
  return (
    msg.conversation ||
    msg.extendedTextMessage?.text ||
    msg.imageMessage?.caption ||
    msg.videoMessage?.caption ||
    msg.buttonsResponseMessage?.selectedDisplayText ||
    msg.listResponseMessage?.title ||
    null
  );
}

async function connectToWhatsApp() {
  if (isReconnecting) return;

  destroySocket();

  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    logger,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger),
    },
    printQRInTerminal: false,
    browser: Browsers.macOS("Safari"),
    syncFullHistory: false,
    markOnlineOnConnect: false,
    keepAliveIntervalMs: 20000,
    connectTimeoutMs: 60000,
    retryRequestDelayMs: 2000,
  });

  store.bind(sock.ev);
  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.clear();
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      console.log("  🏥  Medify WA Bot — Scan QR Code di bawah ini  ");
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
      qrcode.generate(qr, { small: true });
      console.log("\n📱 Buka WhatsApp → Linked Devices → Link a Device");
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
    }

    if (connection === "open") {
      isReconnecting = false;
      console.log("✅  Bot terhubung ke WhatsApp!\n");
    }

    if (connection === "close") {
      const reason = lastDisconnect?.error?.output?.statusCode;
      console.log(`⚠️  Koneksi terputus. Kode: ${reason ?? "tidak diketahui"}`);

      if (reason === DisconnectReason.loggedOut) {
        console.log("🔴  Sesi logout. Hapus auth_info_baileys/ lalu jalankan ulang: npm start");
        destroySocket();
        process.exit(1);
      }

      if (reason === DisconnectReason.connectionReplaced) {
        console.log("🔴  Sesi digantikan (kode 440).");
        console.log("    1. WhatsApp → Linked Devices → Hapus semua perangkat");
        console.log("    2. Hapus folder auth_info_baileys/");
        console.log("    3. npm start → scan QR baru");
        destroySocket();
        process.exit(1);
      }

      if (!isReconnecting) {
        isReconnecting = true;
        const delay = reason === 408 ? 5000 : 3000;
        console.log(`🔄  Reconnect dalam ${delay / 1000}s...`);
        destroySocket();
        setTimeout(() => {
          isReconnecting = false;
          connectToWhatsApp();
        }, delay);
      }
    }
  });

  // ── Incoming messages ─────────────────────────────────────────────────────
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      if (msg.key.fromMe) continue;

      const jid = msg.key.remoteJid;
      if (!jid || isJidBroadcast(jid) || jid === "status@broadcast") continue;
      if (jid.endsWith("@g.us")) continue;

      const text = extractText(msg);
      if (!text) continue;

      // Baileys 6.6.0: LID JIDs use @lid domain, regular phones use @s.whatsapp.net
      // jidNormalizedUser strips device suffix (e.g. :2) — works for both domains
      const sendJid = jidNormalizedUser(jid);
      const isLid = isLidUser(sendJid);

      // Use raw digits for session key (strip domain)
      const phone = sendJid
        .replace("@s.whatsapp.net", "")
        .replace("@lid", "")
        .replace(/\D/g, "");

      console.log(`📨  [${isLid ? "LID:" : ""}${phone}]: ${text}`);

      try {
        if (sock) sock.sendPresenceUpdate("composing", sendJid).catch(() => {});

        const reply = await handleMessage(phone, text);

        if (!sock) {
          console.error(`❌  [${phone}] sock=null setelah handleMessage`);
          return;
        }

        const msgs = Array.isArray(reply) ? reply : [reply];
        for (const m of msgs) {
          if (m) {
            await sock.sendMessage(sendJid, { text: m });
            console.log(`✅  [${phone}] sent: ${String(m).slice(0, 60)}...`);
            if (msgs.length > 1) await new Promise((r) => setTimeout(r, 500));
          }
        }

        if (sock) sock.sendPresenceUpdate("paused", sendJid).catch(() => {});
      } catch (err) {
        console.error(`❌  Error [${phone}]:`, err.message);
        console.error(err.stack);
        if (sock) {
          await sock
            .sendMessage(sendJid, {
              text: "⚠️ Terjadi kesalahan sistem. Silakan ketik *menu* untuk mencoba kembali.",
            })
            .catch((e) => console.error("❌  Gagal kirim error msg:", e.message));
        }
      }
    }
  });

  return sock;
}

export { connectToWhatsApp };
