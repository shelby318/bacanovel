// Moderasi kata Bahasa Indonesia: porno, ujaran kebencian, ajakan negatif, spam.
// Semua kiriman tetap antre persetujuan admin; skor hanya menandai / memblokir yang parah.
const SEVERE = [
  'porno','pornografi','bokep','video mesum','foto telanjang','telanjang','bugil',
  'seks bebas','hubungan seks','jual diri','open bo','bo online','pijat plus',
  'alat kelamin','kemaluan','payudara telanjang','masturbasi','onani',
  'bunuh diri','cara bunuh','gantung diri','sayat nadi','racun untuk membunuh',
  'jual narkoba','beli narkoba','sabu','ganja kering','ekstasi','judi online','slot gacor','togel online',
  'benci suku','benci agama','kafir harus mati','bunuh orang','bom rakitan','cara membuat bom',
];
const FLAGGED = [
  'seksi','mesum','cabul','judi','togel','slot','narkoba','mabuk','alkohol',
  'anjing','bangsat','kontol','memek','ngentot','jancok','tolol','goblok','idiot',
  'sara','rasis','diskriminasi','hoaks','penipuan','pinjaman ilegal','pinjol ilegal',
  'kekerasan','tawuran','begal','maling','korupsi',
];

export function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[@4]/g, 'a').replace(/[03]/g, (c) => (c === '0' ? 'o' : 'e'))
    .replace(/[1!|]/g, 'i').replace(/5/g, 's').replace(/7/g, 't')
    .replace(/(.)\1{2,}/g, '$1$1')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

function hits(normalized, list) {
  const padded = ` ${normalized} `;
  return list.filter((w) => padded.includes(` ${normalize(w)} `) || normalized.includes(normalize(w)));
}

export function moderate(...texts) {
  const normalized = normalize(texts.join(' '));
  const severe = hits(normalized, SEVERE);
  const flagged = hits(normalized, FLAGGED);
  const links = (texts.join(' ').match(/https?:\/\/|t\.me\/|wa\.me\//gi) || []).length;
  const score = severe.length * 10 + flagged.length * 2 + (links > 2 ? 3 : 0);
  return {
    score,
    severe: severe.length > 0,
    flagged: flagged.length > 0 || links > 2,
    // Jangan tampilkan kata pemicu ke user; cukup kategori untuk admin.
    reasons: [
      ...(severe.length ? ['konten_terlarang'] : []),
      ...(flagged.length ? ['kata_kasar_atau_sensitif'] : []),
      ...(links > 2 ? ['banyak_tautan'] : []),
    ],
  };
}
