-- Contoh fiktif; bukan data pribadi siapa pun.
INSERT OR IGNORE INTO users(telegram_id,display_name,username) VALUES
  ('contoh-1','Penulis Contoh',NULL),
  ('contoh-2','Warga Contoh',NULL);
INSERT OR IGNORE INTO posts(id,author_id,title,body,category,status) VALUES
  ('contoh-novel-1','contoh-1','Bab 1: Perpustakaan di Ujung Gang',
   'Sinta menemukan perpustakaan kecil yang hanya buka saat hujan. Di rak paling belakang ada buku tanpa judul, dan halaman pertamanya menulis namanya sendiri. Ini contoh fiktif untuk menunjukkan tampilan BacaNovel.','novel','approved'),
  ('contoh-kegiatan-1','contoh-2','Gotong Royong Membersihkan Taman',
   'Pagi ini warga berkumpul membersihkan taman, menanam bunga, dan berbagi sarapan. Kegiatan sederhana yang membuat lingkungan terasa lebih hidup. Ini contoh fiktif untuk menunjukkan tampilan BacaNovel.','kegiatan','approved');
