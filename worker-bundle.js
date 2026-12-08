// BacaNovel — bundle satu file untuk Cloudflare Worker editor.
// Gabungan src/moderation.js + src/frontend.js (termasuk fitur share) + src/worker.js.
// Tanpa import lokal. Tempel seluruh isi file ini ke editor Worker, lalu Deploy.
// Binding yang dibutuhkan: D1 dengan nama variabel DB.
// Secret/variabel: BOT_TOKEN, WEBHOOK_SECRET, ADMIN_TELEGRAM_ID (opsional: TELEGRAM_CHANNEL_ID).

// ===== src/moderation.js =====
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

function normalize(text) {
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

function moderate(...texts) {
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

// ===== src/frontend.js =====
const HTML = "<!doctype html>\n<html lang=\"id\"><head><meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<title>BacaNovel — Cerita & Kegiatan</title>\n<script src=\"https://telegram.org/js/telegram-web-app.js\"></script>\n<style>\n:root{--bg:#fff8ec;--card:#fff;--ink:#26221c;--muted:#756c5f;--accent:#b5541d;--line:#ead9c2;--ok:#24724a}\n*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:var(--bg);color:var(--ink)}\nheader{padding:20px 16px 8px;max-width:720px;margin:auto}h1{margin:0;font-size:30px}.sub{color:var(--muted);margin:6px 0 0}\nmain{max-width:720px;margin:auto;padding:12px 16px 96px}\nnav{display:flex;gap:8px;overflow:auto;padding:8px 0}button{font:inherit;cursor:pointer}\n.chip,.tab{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:8px 14px;white-space:nowrap}\n.chip.on,.tab.on{background:var(--accent);color:#fff;border-color:var(--accent)}\n.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;margin:12px 0}\n.card h2{margin:4px 0 8px;font-size:20px}.meta{color:var(--muted);font-size:13px}.excerpt{line-height:1.55;color:#453f35}\n.badge{display:inline-block;background:#f7e3c8;color:#7a3c12;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:600}\n.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.grow{flex:1}\n.primary{background:var(--accent);color:#fff;border:0;border-radius:12px;padding:12px 18px;font-weight:700;width:100%}\n.ghost{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 14px}\ninput,select,textarea{width:100%;font:inherit;padding:12px;border:1px solid var(--line);border-radius:12px;background:#fff;margin:6px 0 14px}\ntextarea{min-height:180px;line-height:1.55}label{font-weight:650}\n.tabs{position:fixed;left:0;right:0;bottom:0;background:#fffdf8;border-top:1px solid var(--line);display:flex;justify-content:center;gap:8px;padding:10px calc(10px + env(safe-area-inset-bottom))}\n.body{white-space:pre-wrap;line-height:1.75;font-size:17px}.notice{background:#fff1d6;border:1px solid var(--line);padding:12px;border-radius:12px}\n.comment{border-top:1px solid var(--line);padding:10px 0}.hidden{display:none}.err{color:#a11}.ok{color:var(--ok)}\n.share{margin-top:12px;border-top:1px solid var(--line);padding-top:12px}.share a.ghost{color:inherit;text-decoration:none;display:inline-block}\n.share-msg{color:var(--ok);font-size:13px}\n</style></head><body>\n<header><h1>📖 BacaNovel</h1><p class=\"sub\">Baca dan bagikan novel, cerpen, cerita, dan kegiatan. Semua kiriman diperiksa admin sebelum tampil.</p></header>\n<main>\n<section id=\"view-home\">\n  <input id=\"q\" type=\"search\" placeholder=\"Cari judul atau isi cerita…\" aria-label=\"Cari\">\n  <nav id=\"cats\"></nav><div id=\"list\"><p>Memuat…</p></div>\n</section>\n<section id=\"view-detail\" class=\"hidden\"></section>\n<section id=\"view-write\" class=\"hidden\">\n  <div class=\"card\"><h2>Bagikan cerita / kegiatan</h2>\n  <p class=\"meta\">Konten porno, ujaran kebencian, dan ajakan negatif dilarang. Kiriman tampil setelah disetujui admin.</p>\n  <label>Judul<input id=\"f-title\" maxlength=\"120\" placeholder=\"Judul cerita\"></label>\n  <label>Kategori<select id=\"f-cat\"><option value=\"novel\">Novel</option><option value=\"cerpen\">Cerpen</option><option value=\"cerita\">Cerita</option><option value=\"kegiatan\">Kegiatan</option></select></label>\n  <label>Isi<textarea id=\"f-body\" maxlength=\"20000\" placeholder=\"Tulis ceritamu di sini…\"></textarea></label>\n  <button class=\"primary\" id=\"f-send\">Kirim untuk diperiksa admin</button><p id=\"f-msg\"></p></div>\n</section>\n<section id=\"view-admin\" class=\"hidden\"><h2>Antrean persetujuan</h2><div id=\"queue\"></div></section>\n</main>\n<div class=\"tabs\">\n  <button class=\"tab on\" data-view=\"home\">Beranda</button>\n  <button class=\"tab\" data-view=\"write\">✍️ Tulis</button>\n  <button class=\"tab hidden\" id=\"tab-admin\" data-view=\"admin\">Admin</button>\n</div>\n<script>\nconst tg = window.Telegram?.WebApp; tg?.ready(); tg?.expand();\nconst initData = tg?.initData || '';\nconst headers = () => ({'content-type':'application/json', ...(initData ? {'x-telegram-init-data':initData} : {})});\nconst $ = (s) => document.querySelector(s);\nconst esc = (s) => String(s ?? '').replace(/[&<>\"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]));\nconst cats = [['','Semua'],['novel','Novel'],['cerpen','Cerpen'],['cerita','Cerita'],['kegiatan','Kegiatan']];\nlet category = '', me = null;\nconst postsById = new Map();\nconst postUrl = (id) => new URL('/post/' + encodeURIComponent(id), location.href).href;\nconst shareText = (p) => `${p.title} — oleh ${p.author} di BacaNovel`;\nfunction sharePanel(p){\n  const url = postUrl(p.id), text = shareText(p);\n  const wa = 'https://wa.me/?text=' + encodeURIComponent(text + '\\n' + url);\n  const tgShare = 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text);\n  return `<div class=\"share hidden\" id=\"share-${esc(p.id)}\"><div class=\"row\">\n    <a class=\"ghost\" href=\"${wa}\" target=\"_blank\" rel=\"noopener\">WhatsApp</a>\n    <a class=\"ghost\" href=\"${tgShare}\" target=\"_blank\" rel=\"noopener\">Telegram</a>\n    <button class=\"ghost\" data-share-action=\"copy\" data-post-id=\"${esc(p.id)}\">Salin tautan</button>\n    ${navigator.share ? `<button class=\"ghost\" data-share-action=\"native\" data-post-id=\"${esc(p.id)}\">Bagikan…</button>` : ''}\n    <span class=\"share-msg\" id=\"share-msg-${esc(p.id)}\" role=\"status\"></span></div></div>`;\n}\nasync function copyText(text){\n  if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return; }\n  const ta = document.createElement('textarea');\n  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';\n  document.body.appendChild(ta); ta.select();\n  const ok = document.execCommand('copy'); ta.remove();\n  if (!ok) throw new Error('Gagal menyalin tautan.');\n}\ndocument.addEventListener('click', async (e) => {\n  const toggle = e.target.closest('[data-share-toggle]');\n  if (toggle) { document.getElementById('share-' + toggle.dataset.shareToggle)?.classList.toggle('hidden'); return; }\n  const btn = e.target.closest('[data-share-action]');\n  if (!btn) return;\n  const p = postsById.get(btn.dataset.postId);\n  if (!p) return;\n  const msg = document.getElementById('share-msg-' + p.id);\n  try {\n    if (btn.dataset.shareAction === 'copy') { await copyText(postUrl(p.id)); if (msg) msg.textContent = 'Tautan disalin.'; }\n    else if (btn.dataset.shareAction === 'native') {\n      await navigator.share({title:p.title, text:shareText(p), url:postUrl(p.id)});\n    }\n  } catch (err) {\n    if (err?.name !== 'AbortError' && msg) msg.textContent = err.message || 'Gagal membagikan.';\n  }\n});\nasync function api(path, opts={}) {\n  const r = await fetch(path, {...opts, headers:{...headers(), ...(opts.headers||{})}});\n  const data = await r.json().catch(()=>({}));\n  if (!r.ok) throw new Error(data.error || 'Gagal memuat.');\n  return data;\n}\nfunction show(view){\n  for (const v of ['home','detail','write','admin']) $('#view-'+v).classList.toggle('hidden', v!==view);\n  document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('on', b.dataset.view===view));\n  window.scrollTo(0,0);\n  if (view==='admin') loadQueue();\n}\ndocument.querySelectorAll('.tab').forEach(b=>b.onclick=()=>show(b.dataset.view));\n$('#cats').innerHTML = cats.map(([v,l])=>`<button class=\"chip ${v===''?'on':''}\" data-cat=\"${v}\">${l}</button>`).join('');\ndocument.querySelectorAll('.chip').forEach(b=>b.onclick=()=>{category=b.dataset.cat;\n  document.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===b)); loadPosts();});\nlet timer; $('#q').oninput=()=>{clearTimeout(timer);timer=setTimeout(loadPosts,300)};\nasync function loadPosts(){\n  try{\n    const {posts} = await api(`/api/posts?category=${category}&q=${encodeURIComponent($('#q').value)}`);\n    posts.forEach(p=>postsById.set(p.id,p));\n    $('#list').innerHTML = posts.length ? posts.map(p=>`\n      <article class=\"card\"><span class=\"badge\">${esc(p.category)}</span>\n      <h2>${esc(p.title)}</h2><p class=\"meta\">oleh ${esc(p.author)}</p>\n      <p class=\"excerpt\">${esc(p.body.slice(0,220))}${p.body.length>220?'…':''}</p>\n      <div class=\"row\"><span>❤️ ${p.like_count}</span><span>💬 ${p.comment_count}</span><span class=\"grow\"></span>\n      <button class=\"ghost\" data-share-toggle=\"${esc(p.id)}\">Bagikan</button>\n      <button class=\"ghost\" onclick=\"openPost('${p.id}')\">Baca</button></div>${sharePanel(p)}</article>`).join('')\n      : '<div class=\"card\">Belum ada cerita pada kategori ini. Jadilah yang pertama menulis.</div>';\n  }catch(e){ $('#list').innerHTML=`<div class=\"card err\">${esc(e.message)}</div>`; }\n}\nfunction goHome(){ history.pushState({},'', '/'); show('home'); }\nasync function openPost(id, {push=true}={}){\n  try{\n    const {post,comments,liked} = await api('/api/posts/'+id);\n    postsById.set(post.id, post);\n    if (push && location.pathname !== '/post/'+post.id) history.pushState({},'', '/post/'+encodeURIComponent(post.id));\n    $('#view-detail').innerHTML = `\n      <button class=\"ghost\" onclick=\"goHome()\">← Kembali</button>\n      <article class=\"card\"><span class=\"badge\">${esc(post.category)}</span><h2>${esc(post.title)}</h2>\n      <p class=\"meta\">oleh ${esc(post.author)}</p><div class=\"body\">${esc(post.body)}</div>\n      <div class=\"row\" style=\"margin-top:16px\">\n        <button class=\"ghost\" id=\"like\">${liked?'❤️':'🤍'} <span id=\"like-n\">${post.like_count}</span></button>\n        <button class=\"ghost\" data-share-toggle=\"${esc(post.id)}\">Bagikan</button>\n        <button class=\"ghost\" id=\"report\">Laporkan</button></div>${sharePanel(post)}</article>\n      <div class=\"card\"><h2>Komentar</h2>\n      ${comments.length?comments.map(c=>`<div class=\"comment\"><b>${esc(c.author)}</b><div>${esc(c.body)}</div></div>`).join(''):'<p class=\"meta\">Belum ada komentar.</p>'}\n      <textarea id=\"c-body\" style=\"min-height:80px\" maxlength=\"1000\" placeholder=\"Tulis komentar yang sopan…\"></textarea>\n      <button class=\"primary\" id=\"c-send\">Kirim komentar</button><p id=\"c-msg\"></p></div>`;\n    show('detail');\n    $('#like').onclick = async () => { try{ const r=await api(`/api/posts/${id}/like`,{method:'POST',body:'{}'});\n      $('#like').innerHTML=`${r.liked?'❤️':'🤍'} <span>${r.like_count}</span>`; }catch(e){ alert(e.message); } };\n    $('#report').onclick = async () => { try{ const r=await api(`/api/posts/${id}/report`,{method:'POST',body:JSON.stringify({reason:'Dilaporkan pembaca'})}); alert(r.message); }catch(e){ alert(e.message); } };\n    $('#c-send').onclick = async () => { try{ const r=await api(`/api/posts/${id}/comments`,{method:'POST',body:JSON.stringify({body:$('#c-body').value})});\n      $('#c-msg').textContent=r.message; if(r.status==='approved') openPost(id); }catch(e){ $('#c-msg').textContent=e.message; } };\n  }catch(e){ alert(e.message); }\n}\n$('#f-send').onclick = async () => {\n  const msg=$('#f-msg'); msg.textContent='Mengirim…';\n  try{\n    const r=await api('/api/posts',{method:'POST',body:JSON.stringify({title:$('#f-title').value,category:$('#f-cat').value,body:$('#f-body').value})});\n    msg.className='ok'; msg.textContent=r.message; $('#f-title').value=''; $('#f-body').value='';\n  }catch(e){ msg.className='err'; msg.textContent=e.message; }\n};\nasync function loadQueue(){\n  try{\n    const {posts,comments}=await api('/api/admin/queue');\n    $('#queue').innerHTML =\n      (posts.length?posts.map(p=>`<div class=\"card\"><span class=\"badge\">${esc(p.category)}</span><h2>${esc(p.title)}</h2>\n        <p class=\"meta\">oleh ${esc(p.author)}</p><div class=\"body\">${esc(p.body)}</div>\n        <div class=\"row\"><button class=\"ghost\" onclick=\"review('${p.id}','approve')\">✅ Setujui</button>\n        <button class=\"ghost\" onclick=\"review('${p.id}','reject')\">❌ Tolak</button></div></div>`).join('')\n        :'<div class=\"card\">Tidak ada kiriman menunggu.</div>') +\n      (comments.length?'<h3>Komentar menunggu</h3>'+comments.map(c=>`<div class=\"card\"><p class=\"meta\">${esc(c.author)} · ${esc(c.post_title)}</p>\n        <div>${esc(c.body)}</div><div class=\"row\"><button class=\"ghost\" onclick=\"reviewComment('${c.id}','approve')\">✅ Setujui</button>\n        <button class=\"ghost\" onclick=\"reviewComment('${c.id}','reject')\">❌ Tolak</button></div></div>`).join(''):'');\n  }catch(e){ $('#queue').innerHTML=`<div class=\"card err\">${esc(e.message)}</div>`; }\n}\nasync function review(id,decision){ await api(`/api/admin/posts/${id}/${decision}`,{method:'POST',body:'{}'}); loadQueue(); loadPosts(); }\nasync function reviewComment(id,decision){ await api(`/api/admin/comments/${id}/${decision}`,{method:'POST',body:'{}'}); loadQueue(); }\nconst linkedPostId = () => {\n  const m = location.pathname.match(/^\\/post\\/([\\w-]+)$/);\n  return m ? decodeURIComponent(m[1]) : new URLSearchParams(location.search).get('post');\n};\nwindow.addEventListener('popstate', () => {\n  const id = linkedPostId();\n  if (id) openPost(id,{push:false}); else show('home');\n});\n(async()=>{ try{ me=await api('/api/me'); if(me.user?.isAdmin) $('#tab-admin').classList.remove('hidden');\n  if(!me.authReady) $('#list').insertAdjacentHTML('beforebegin','<div class=\"notice\">Mode baca saja: bot Telegram belum dihubungkan, jadi menulis, like, dan komentar belum aktif.</div>');\n}catch{} await loadPosts();\n  const id = linkedPostId();\n  if (id) openPost(id,{push:false});\n})();\n</script></body></html>\n";

// ===== src/worker.js =====

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const err = (message, status = 400) => json({ error: message }, status);
const id = () => crypto.randomUUID();
const clean = (v, max) => String(v ?? '').trim().slice(0, max);

async function hmacHex(keyBytes, message) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Validasi Telegram Mini App initData (HMAC-SHA256, kunci turunan "WebAppData").
async function validateInitData(initData, botToken) {
  if (!initData || !botToken) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const check = [...params.entries()].sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = await crypto.subtle.importKey('raw', new TextEncoder().encode('WebAppData'),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const secretBytes = await crypto.subtle.sign('HMAC', secret, new TextEncoder().encode(botToken));
  const expected = await hmacHex(secretBytes, check);
  if (expected !== hash.toLowerCase()) return null;
  const authDate = Number(params.get('auth_date') || 0);
  if (!authDate || Math.abs(Date.now() / 1000 - authDate) > 86400) return null;
  try {
    const user = JSON.parse(params.get('user') || 'null');
    if (!user?.id) return null;
    return {
      telegram_id: String(user.id),
      display_name: clean([user.first_name, user.last_name].filter(Boolean).join(' ') || user.username || 'Pembaca', 80),
      username: user.username ? clean(user.username, 64) : null,
    };
  } catch { return null; }
}

async function currentUser(request, env) {
  const user = await validateInitData(request.headers.get('x-telegram-init-data'), env.BOT_TOKEN);
  if (user) return user;
  // Hanya untuk uji lokal; jangan aktifkan di produksi.
  if (env.ALLOW_DEMO_AUTH === '1') {
    const demo = request.headers.get('x-demo-user');
    if (demo) return { telegram_id: `demo-${clean(demo, 40)}`, display_name: clean(demo, 80), username: null };
  }
  return null;
}
const isAdmin = (user, env) => Boolean(user && env.ADMIN_TELEGRAM_ID && user.telegram_id === String(env.ADMIN_TELEGRAM_ID));

async function ensureUser(env, user) {
  await env.DB.prepare(`INSERT INTO users(telegram_id,display_name,username) VALUES(?,?,?)
    ON CONFLICT(telegram_id) DO UPDATE SET display_name=excluded.display_name, username=excluded.username`)
    .bind(user.telegram_id, user.display_name, user.username).run();
}

async function telegram(env, method, payload) {
  if (!env.BOT_TOKEN) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    return data?.ok ? data.result : null;
  } catch { return null; }
}

const postSelect = `SELECT p.id,p.title,p.body,p.category,p.status,p.created_at,
  u.display_name AS author,
  (SELECT COUNT(*) FROM likes l WHERE l.post_id=p.id) AS like_count,
  (SELECT COUNT(*) FROM comments c WHERE c.post_id=p.id AND c.status='approved') AS comment_count
  FROM posts p JOIN users u ON u.telegram_id=p.author_id`;

async function notifyAdmin(env, post, author) {
  if (!env.ADMIN_TELEGRAM_ID) return;
  await telegram(env, 'sendMessage', {
    chat_id: env.ADMIN_TELEGRAM_ID,
    text: `Kiriman baru menunggu persetujuan\n\n${post.title}\nKategori: ${post.category}\nOleh: ${author}\nSkor moderasi: ${post.moderation_score}\n\n${post.body.slice(0, 800)}`,
    reply_markup: { inline_keyboard: [[
      { text: '✅ Setujui', callback_data: `approve:${post.id}` },
      { text: '❌ Tolak', callback_data: `reject:${post.id}` },
    ]] },
  });
}

async function mirrorToChannel(env, post) {
  // Telegram sebagai cermin/arsip publik; D1 tetap sumber data yang bisa dicari.
  if (!env.TELEGRAM_CHANNEL_ID) return null;
  const msg = await telegram(env, 'sendMessage', {
    chat_id: env.TELEGRAM_CHANNEL_ID,
    text: `${post.title}\n\n${post.body.slice(0, 3500)}`,
  });
  return msg?.message_id ?? null;
}

async function reviewPost(env, postId, decision, reviewerId) {
  const status = decision === 'approve' ? 'approved' : 'rejected';
  const { results } = await env.DB.prepare(`${postSelect} WHERE p.id=?`).bind(postId).all();
  const post = results[0];
  if (!post) return null;
  await env.DB.prepare(`UPDATE posts SET status=?, reviewed_at=datetime('now'), reviewed_by=? WHERE id=?`)
    .bind(status, reviewerId, postId).run();
  if (status === 'approved') {
    const messageId = await mirrorToChannel(env, post);
    if (messageId) await env.DB.prepare('UPDATE posts SET telegram_message_id=? WHERE id=?').bind(messageId, postId).run();
  }
  return { ...post, status };
}

async function handleWebhook(request, env) {
  if (env.WEBHOOK_SECRET && request.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) {
    return err('Tidak sah', 401);
  }
  const update = await request.json().catch(() => ({}));
  const msg = update.message;
  if (msg?.text === '/id') {
    await telegram(env, 'sendMessage', { chat_id: msg.chat.id, text: `ID Telegram kamu: ${msg.from.id}` });
  }
  if (msg?.text === '/start') {
    await telegram(env, 'sendMessage', {
      chat_id: msg.chat.id,
      text: 'Selamat datang di BacaNovel. Buka tombol menu untuk membaca dan membagikan cerita atau kegiatan. Semua kiriman diperiksa admin sebelum tampil.',
    });
  }
  const cb = update.callback_query;
  if (cb?.data) {
    const [decision, postId] = cb.data.split(':');
    if (String(cb.from.id) !== String(env.ADMIN_TELEGRAM_ID || '')) {
      await telegram(env, 'answerCallbackQuery', { callback_query_id: cb.id, text: 'Hanya admin.', show_alert: true });
    } else if (['approve', 'reject'].includes(decision) && postId) {
      const post = await reviewPost(env, postId, decision, String(cb.from.id));
      await telegram(env, 'answerCallbackQuery', {
        callback_query_id: cb.id,
        text: post ? (decision === 'approve' ? 'Disetujui dan diterbitkan.' : 'Ditolak.') : 'Kiriman tidak ditemukan.',
      });
    }
  }
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    try {
      if (path === '/' || path === '/index.html' || /^\/post\/[\w-]+$/.test(path)) {
        return new Response(HTML, { headers: { 'content-type': 'text/html; charset=utf-8' } });
      }
      if (path === '/api/health') return json({ ok: true, app: 'BacaNovel', authReady: Boolean(env.BOT_TOKEN) });
      if (path === '/telegram/webhook' && request.method === 'POST') return handleWebhook(request, env);

      if (path === '/api/me') {
        const user = await currentUser(request, env);
        return json({ user: user && { name: user.display_name, isAdmin: isAdmin(user, env) }, authReady: Boolean(env.BOT_TOKEN) });
      }

      if (path === '/api/posts' && request.method === 'GET') {
        const category = url.searchParams.get('category');
        const q = clean(url.searchParams.get('q'), 80);
        let sql = `${postSelect} WHERE p.status='approved'`;
        const binds = [];
        if (['novel', 'cerpen', 'cerita', 'kegiatan'].includes(category)) { sql += ' AND p.category=?'; binds.push(category); }
        if (q) { sql += ' AND (p.title LIKE ? OR p.body LIKE ?)'; binds.push(`%${q}%`, `%${q}%`); }
        sql += ' ORDER BY p.created_at DESC LIMIT 50';
        const { results } = await env.DB.prepare(sql).bind(...binds).all();
        return json({ posts: results });
      }

      const postMatch = path.match(/^\/api\/posts\/([\w-]+)$/);
      if (postMatch && request.method === 'GET') {
        const { results } = await env.DB.prepare(`${postSelect} WHERE p.id=? AND p.status='approved'`).bind(postMatch[1]).all();
        if (!results[0]) return err('Cerita tidak ditemukan', 404);
        const comments = await env.DB.prepare(`SELECT c.id,c.body,c.created_at,u.display_name AS author
          FROM comments c JOIN users u ON u.telegram_id=c.author_id
          WHERE c.post_id=? AND c.status='approved' ORDER BY c.created_at`).bind(postMatch[1]).all();
        const user = await currentUser(request, env);
        let liked = false;
        if (user) {
          const row = await env.DB.prepare('SELECT 1 AS x FROM likes WHERE post_id=? AND user_id=?')
            .bind(postMatch[1], user.telegram_id).first();
          liked = Boolean(row);
        }
        return json({ post: results[0], comments: comments.results, liked });
      }

      // Semua aksi tulis butuh identitas Telegram yang tervalidasi.
      const user = await currentUser(request, env);
      if (!user) return err(env.BOT_TOKEN ? 'Buka BacaNovel dari Telegram untuk melanjutkan.' : 'Bot Telegram belum dihubungkan.', 401);
      await ensureUser(env, user);

      if (path === '/api/posts' && request.method === 'POST') {
        const data = await request.json().catch(() => ({}));
        const title = clean(data.title, 120);
        const body = clean(data.body, 20000);
        const category = ['novel', 'cerpen', 'cerita', 'kegiatan'].includes(data.category) ? data.category : 'cerita';
        if (title.length < 3) return err('Judul minimal 3 karakter.');
        if (body.length < 30) return err('Isi minimal 30 karakter.');
        const mod = moderate(title, body);
        if (mod.severe) return err('Kiriman mengandung konten terlarang dan tidak dapat dikirim.', 422);
        const post = { id: id(), title, body, category, moderation_score: mod.score };
        await env.DB.prepare(`INSERT INTO posts(id,author_id,title,body,category,status,moderation_score,moderation_reasons)
          VALUES(?,?,?,?,?,'pending',?,?)`)
          .bind(post.id, user.telegram_id, title, body, category, mod.score, JSON.stringify(mod.reasons)).run();
        await notifyAdmin(env, post, user.display_name);
        return json({ ok: true, status: 'pending', message: 'Terima kasih. Kiriman menunggu persetujuan admin.' }, 201);
      }

      const likeMatch = path.match(/^\/api\/posts\/([\w-]+)\/like$/);
      if (likeMatch && request.method === 'POST') {
        const existing = await env.DB.prepare('SELECT 1 AS x FROM likes WHERE post_id=? AND user_id=?')
          .bind(likeMatch[1], user.telegram_id).first();
        if (existing) {
          await env.DB.prepare('DELETE FROM likes WHERE post_id=? AND user_id=?').bind(likeMatch[1], user.telegram_id).run();
        } else {
          await env.DB.prepare(`INSERT INTO likes(post_id,user_id)
            SELECT id,? FROM posts WHERE id=? AND status='approved'`).bind(user.telegram_id, likeMatch[1]).run();
        }
        const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM likes WHERE post_id=?').bind(likeMatch[1]).first();
        return json({ liked: !existing, like_count: row.n });
      }

      const commentMatch = path.match(/^\/api\/posts\/([\w-]+)\/comments$/);
      if (commentMatch && request.method === 'POST') {
        const data = await request.json().catch(() => ({}));
        const body = clean(data.body, 1000);
        if (body.length < 2) return err('Komentar terlalu pendek.');
        const mod = moderate(body);
        if (mod.severe) return err('Komentar mengandung konten terlarang.', 422);
        const status = mod.flagged ? 'pending' : 'approved';
        const commentId = id();
        await env.DB.prepare(`INSERT INTO comments(id,post_id,author_id,body,status,moderation_score,moderation_reasons)
          SELECT ?,id,?,?,?,?,? FROM posts WHERE id=? AND status='approved'`)
          .bind(commentId, user.telegram_id, body, status, mod.score, JSON.stringify(mod.reasons), commentMatch[1]).run();
        return json({ ok: true, status, message: status === 'pending' ? 'Komentar menunggu pemeriksaan admin.' : 'Komentar diterbitkan.' }, 201);
      }

      const reportMatch = path.match(/^\/api\/posts\/([\w-]+)\/report$/);
      if (reportMatch && request.method === 'POST') {
        const data = await request.json().catch(() => ({}));
        await env.DB.prepare('INSERT OR IGNORE INTO reports(id,post_id,reporter_id,reason) VALUES(?,?,?,?)')
          .bind(id(), reportMatch[1], user.telegram_id, clean(data.reason, 300) || 'Dilaporkan pembaca').run();
        return json({ ok: true, message: 'Laporan diterima admin.' });
      }

      if (path.startsWith('/api/admin/')) {
        if (!isAdmin(user, env)) return err('Hanya admin.', 403);
        if (path === '/api/admin/queue' && request.method === 'GET') {
          const posts = await env.DB.prepare(`${postSelect} WHERE p.status='pending' ORDER BY p.created_at`).all();
          const comments = await env.DB.prepare(`SELECT c.id,c.body,c.created_at,u.display_name AS author,p.title AS post_title
            FROM comments c JOIN users u ON u.telegram_id=c.author_id JOIN posts p ON p.id=c.post_id
            WHERE c.status='pending' ORDER BY c.created_at`).all();
          return json({ posts: posts.results, comments: comments.results });
        }
        const reviewMatch = path.match(/^\/api\/admin\/posts\/([\w-]+)\/(approve|reject)$/);
        if (reviewMatch && request.method === 'POST') {
          const post = await reviewPost(env, reviewMatch[1], reviewMatch[2], user.telegram_id);
          return post ? json({ ok: true, post }) : err('Kiriman tidak ditemukan', 404);
        }
        const commentReview = path.match(/^\/api\/admin\/comments\/([\w-]+)\/(approve|reject)$/);
        if (commentReview && request.method === 'POST') {
          await env.DB.prepare('UPDATE comments SET status=? WHERE id=?')
            .bind(commentReview[2] === 'approve' ? 'approved' : 'rejected', commentReview[1]).run();
          return json({ ok: true });
        }
      }
      return err('Tidak ditemukan', 404);
    } catch (e) {
      return err('Terjadi kesalahan. Coba lagi.', 500);
    }
  },
};
