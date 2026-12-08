# BacaNovel

Platform cerita & kegiatan untuk Telegram Mini App: user mengunggah novel/cerpen/cerita/kegiatan,
orang lain membaca, memberi like, berkomentar, dan membagikan tiap cerita/kegiatan ke WhatsApp,
Telegram, salin tautan, atau Web Share API bila tersedia. Tautan `/post/<id>` membuka cerita yang
sama. Semua kiriman masuk antrean dan hanya tampil
setelah disetujui admin. Konten porno/negatif dibatasi filter kata (yang parah diblokir,
yang sensitif ditandai untuk admin; komentar kasar ditahan).

## Arsitektur (realistis soal "database Telegram")

Telegram tidak menyediakan database yang bisa dicari/di-query, jadi:

- **Cloudflare D1** = database utama (users, posts, likes, comments, reports) — lihat `schema.sql`.
- **Cloudflare Worker** (`src/worker.js`) = API + menyajikan frontend Mini App (`public/index.html`,
  di-inline ke `src/frontend.js` oleh `scripts/build.mjs`).
- **Telegram** = identitas user (initData Mini App divalidasi HMAC-SHA256 di server),
  notifikasi + tombol Setujui/Tolak ke admin lewat bot, dan cermin arsip publik ke channel
  (opsional, `TELEGRAM_CHANNEL_ID`) setiap kiriman disetujui.

Tanpa `BOT_TOKEN`, aplikasi berjalan mode baca-saja (contoh fiktif tampil; menulis/like/komentar nonaktif).

## Uji lokal

```bash
node scripts/build.mjs
node test/test.mjs   # integrasi: moderasi, initData, antrean admin, like, komentar
```

## Status deploy

Connector Cloudflare terhubung, tetapi izinnya **tidak mencakup** scope D1/Workers
(`d1.write`, `workers-scripts.write` ditolak API), jadi deploy otomatis dari sini tidak bisa.
Kode siap deploy; langkah di bawah untuk parent (browser) / Martin.

## Langkah deploy persis (parent browser)

1. **BotFather** (Telegram Web, akun Martin): `/newbot` → nama `BacaNovel` → username `bacanovel_bot`
   (tampak tersedia saat dicek; bila ditolak pakai alternatif terdekat). Simpan token **hanya**
   untuk ditempel langsung ke Cloudflare di langkah 4 — jangan kirim token ke chat.
2. **Cloudflare dashboard** (login akun Martin): Workers & Pages → D1 → buat database `bacanovel`,
   lalu di tab Console jalankan isi `schema.sql` dan `seed.sql`.
3. Buat Worker `bacanovel`, tempel/deploy `src/worker.js` beserta modul `src/moderation.js` dan
   `src/frontend.js` (atau dari terminal: `npx wrangler deploy` setelah `database_id` di
   `wrangler.toml` diisi). Tambahkan binding D1: nama variabel `DB` → database `bacanovel`.
   Aktifkan subdomain `*.workers.dev` untuk worker ini; catat URL-nya.
4. Di Worker → Settings → Variables and Secrets, tambahkan **secret** `BOT_TOKEN` (tempel dari
   BotFather) dan `WEBHOOK_SECRET` (string acak panjang). Tambahkan variabel biasa
   `ADMIN_TELEGRAM_ID` setelah langkah 6 (boleh menyusul), dan opsional `TELEGRAM_CHANNEL_ID`.
5. **Webhook**: buka di browser (ganti placeholder, jangan bagikan URL ini):
   `https://api.telegram.org/bot<TOKEN>/setWebhook?url=<URL_WORKER>/telegram/webhook&secret_token=<WEBHOOK_SECRET>`
   Pastikan balasannya `{"ok":true,...}`.
6. Martin chat bot-nya, kirim `/id` → bot membalas ID Telegram Martin. Isi ID itu sebagai
   `ADMIN_TELEGRAM_ID` di Worker (langkah 4), lalu deploy ulang bila diminta dashboard.
7. **BotFather**: `/mybots` → BacaNovel → Bot Settings → Menu Button → isi URL Worker,
   judul `BacaNovel`. (Atau `/setmenubutton`.)
8. Verifikasi: buka @bacanovel_bot → tombol menu membuka Mini App; kirim cerita uji →
   admin menerima notifikasi dengan tombol ✅/❌; setujui → cerita tampil di Beranda;
   uji like dan komentar dari akun lain.
9. Opsional cermin channel: buat channel publik, jadikan bot admin channel, isi
   `TELEGRAM_CHANNEL_ID` dengan `@namachannel`.

Alternatif: hubungkan ulang connector Cloudflare dengan scope `d1.write` + `workers-scripts.write`,
lalu deploy bisa dilakukan dari sini tanpa dashboard (token bot tetap dipasang sebagai secret
langsung di Cloudflare, bukan lewat chat).

## Keamanan

- Token bot & webhook secret hanya sebagai Cloudflare secret; tidak ada di repo/chat.
- Identitas user hanya dari initData Telegram tervalidasi; `ALLOW_DEMO_AUTH` hanya untuk uji lokal.
- Semua kiriman `pending` sampai admin menyetujui; komentar sensitif ditahan; ada tombol Laporkan.
