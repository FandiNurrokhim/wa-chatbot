import 'dotenv/config';
import { connectToWhatsApp } from './src/bot/index.js';

console.log('');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('   🏥  Medify WhatsApp Bot — Starting Up...   ');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋  Bot dihentikan. Sampai jumpa!');
  process.exit(0);
});

process.on('uncaughtException', (err) => {
  console.error('💥  Uncaught Exception:', err.message);
  // Don't crash on non-fatal errors
  if (err.message?.includes('ECONNRESET') || err.message?.includes('Timed Out')) return;
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error('💥  Unhandled Rejection:', reason?.message || reason);
});

connectToWhatsApp().catch((err) => {
  console.error('❌  Gagal menjalankan bot:', err.message);
  process.exit(1);
});
