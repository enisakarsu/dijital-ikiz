/* ============================================================
   Dijital İkiz — Görüşme Akışı (Stage 1: rule-based)
   Kaynak: AkademiQ "GMY Dijital İkiz Görüşme Metodolojisi",
   "Soru Başlıkları ve Örnek Soru Seti", "Çalışma Profili".

   Not: Bu aşama backend/LLM olmadan çalışır (offline-first PWA).
   İlerleyen aşamada her cevap bir Cloudflare Worker'a gönderilip
   dinamik takip soruları üretilebilecek şekilde tasarlandı —
   bkz. config.endpoint.
   ============================================================ */

const config = {
  // İleride Worker bağlanınca bu adres doldurulacak. Boşken yerel akış çalışır.
  endpoint: "", // ör: "https://dijital-ikiz.<account>.workers.dev/api/turn"
  storageKey: "dijital-ikiz:v1",
};

/* 7 ana bölüm — döküman soruları birebir. Her bölümde örnek sorular var;
   görüşme cevaba göre derinleşebilir (metodoloji notu). */
const SECTIONS = [
  {
    id: "rol",
    title: "Kurumsal Rol ve Sorumluluklar",
    intro: "Önce rolünüzü ve sorumluluk alanlarınızı anlayalım.",
    questions: [
      "Mevcut göreviniz nedir?",
      "Hangi alanlardan sorumlusunuz?",
      "Doğrudan karar verdiğiniz başlıca konular nelerdir?",
      "Düzenli takip ettiğiniz temel süreçler nelerdir?",
      "Zamanınızın büyük bölümünü hangi çalışmalar oluşturuyor?",
      "Dijital ikizden temel beklentiniz nedir?",
    ],
  },
  {
    id: "surec",
    title: "Düzenli Yönetim Süreçleri ve Bilgi Akışları",
    intro: "Şimdi çalışma düzeninizi ve bilgi akışlarınızı konuşalım.",
    questions: [
      "Düzenli katıldığınız yönetim süreçleri nelerdir?",
      "Hazırlık gerektiren toplantılar hangileridir?",
      "Düzenli takip ettiğiniz raporlar nelerdir?",
      "Bu bilgiler size hangi ekiplerden gelir?",
      "En fazla koordinasyon gerektiren süreçler hangileridir?",
      "Belirli dönemlerde yoğunlaşan çalışmalar var mıdır?",
    ],
  },
  {
    id: "destek",
    title: "Dijital Destek ve Katma Değer Alanları",
    intro: "Dijital ikizin size nerede zaman kazandırabileceğine bakalım.",
    questions: [
      "Hangi çalışmalar daha fazla hazırlık gerektiriyor?",
      "Size zaman kazandıracak dijital destek alanları nelerdir?",
      "Otomatik yönetici özetlerinde hangi başlıkları görmek istersiniz?",
      "Hangi süreçlerde araştırma desteği faydalı olur?",
      "Daha erken haberdar olmak istediğiniz gelişmeler nelerdir?",
      "Hangi çalışmalar otomatikleşebilir?",
    ],
  },
  {
    id: "izleme",
    title: "İzleme, Araştırma ve Erken Uyarı İhtiyaçları",
    intro: "Neleri takip etmeniz gerektiğini ve erken uyarı ihtiyaçlarınızı belirleyelim.",
    questions: [
      "Düzenli takip ettiğiniz yayınlar nelerdir?",
      "Takip ettiğiniz sektör veya rakipler hangileridir?",
      "Sürekli takip ettiğiniz uzman kişiler var mıdır?",
      "Güvenilir kaynak bulmakta zorlandığınız alanlar nelerdir?",
      "Günlük yönetici özetinde hangi başlıkları görmek istersiniz?",
      "Erken haberdar olmanız gereken gelişmeler nelerdir?",
    ],
  },
  {
    id: "iletisim",
    title: "İletişim Tarzı ve Muhataba Göre Üslup",
    intro: "Dijital ikizin sizin gibi yazabilmesi için iletişim tarzınızı tanıyalım.",
    questions: [
      "Üst yönetime yazarken nasıl bir dil kullanırsınız?",
      "Ekibinize yazarken üslubunuz değişir mi?",
      "Müşteri ve regülatör iletişiminde nelere dikkat edersiniz?",
      "Bir olumsuzluğu nasıl ifade edersiniz?",
      "Kaçındığınız kelime veya ifadeler var mıdır?",
      "Bilgiyi özet mi detaylı mı sunmayı tercih edersiniz?",
    ],
  },
  {
    id: "sinir",
    title: "Temsil Sınırları, Onay Mekanizmaları ve Veri Güvenliği",
    intro: "Son olarak yetki sınırlarını ve veri güvenliği kurallarını netleştirelim.",
    questions: [
      "Dijital ikizin hazırlamamasını istediğiniz içerikler var mıdır?",
      "Hangi çıktılar mutlaka onayınıza sunulmalıdır?",
      "Hangi rutin çalışmalar otomatik yürütülebilir?",
      "Veri kullanımında hassas gördüğünüz alanlar nelerdir?",
      "Anonimleştirilmiş veriler hangi ölçüde kullanılabilir?",
      "KVKK ve bankacılık sırrı kapsamında dikkat edilmesini istediğiniz hususlar nelerdir?",
    ],
  },
  {
    id: "dogrulama",
    title: "Çalışma Profilinin Doğrulanması",
    intro: "Bu bölümde yeni soru yok. Verdiğiniz bilgileri birlikte gözden geçirip onayınızı alıyoruz.",
    questions: [], // özel akış: profil özetini gösterir
  },
];

/* ---------- Durum ---------- */
const state = {
  sectionIndex: 0,
  questionIndex: 0,
  answers: {}, // { "rol#0": "cevap", ... }
  started: false,
};

/* ---------- DOM ---------- */
const el = {
  thread: document.getElementById("thread"),
  threadInner: document.getElementById("threadInner"),
  form: document.getElementById("composer"),
  input: document.getElementById("input"),
  send: document.getElementById("sendBtn"),
  chips: document.getElementById("chips"),
  progressRail: document.getElementById("progressRail"),
  progressCurrent: document.getElementById("progressCurrent"),
  progressCount: document.getElementById("progressCount"),
  themeToggle: document.getElementById("themeToggle"),
  resetBtn: document.getElementById("resetBtn"),
};

/* ---------- SVG ikonlar (emoji yok — design system kuralı) ---------- */
const ICONS = {
  bot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01M9 16h6"/><path d="M2 13v2M22 13v2"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-3.3 3.6-6 8-6s8 2.7 8 6"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v5h5"/><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M8 13h8M8 17h6"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
};

/* ============================================================
   Yardımcılar
   ============================================================ */
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function scrollToBottom() {
  requestAnimationFrame(() => { el.thread.scrollTop = el.thread.scrollHeight; });
}

function saveState() {
  try { localStorage.setItem(config.storageKey, JSON.stringify({ ...state, _ts: Date.now() })); } catch (_) {}
}
function loadState() {
  try {
    const raw = localStorage.getItem(config.storageKey);
    if (!raw) return false;
    const data = JSON.parse(raw);
    Object.assign(state, { sectionIndex: data.sectionIndex || 0, questionIndex: data.questionIndex || 0, answers: data.answers || {}, started: !!data.started });
    return state.started;
  } catch (_) { return false; }
}

/* ============================================================
   Mesaj render
   ============================================================ */
function addMessage(role, html, meta) {
  const row = document.createElement("div");
  row.className = `msg msg--${role}`;
  row.innerHTML = `
    <div class="avatar">${role === "assistant" ? ICONS.bot : ICONS.user}</div>
    <div class="bubble">${html}${meta ? `<span class="bubble__meta">${escapeHtml(meta)}</span>` : ""}</div>
  `;
  el.threadInner.appendChild(row);
  scrollToBottom();
  return row;
}

function addDivider(text) {
  const d = document.createElement("div");
  d.className = "section-divider";
  d.textContent = text;
  el.threadInner.appendChild(d);
}

function showTyping() {
  const row = document.createElement("div");
  row.className = "msg msg--assistant";
  row.id = "typingRow";
  row.innerHTML = `<div class="avatar">${ICONS.bot}</div><div class="bubble"><span class="typing"><span></span><span></span><span></span></span></div>`;
  el.threadInner.appendChild(row);
  scrollToBottom();
}
function hideTyping() { document.getElementById("typingRow")?.remove(); }

/* assistant mesajını "yazıyor" gecikmesiyle sun (doğal his) */
function assistantSay(html, meta, delay = 650) {
  return new Promise((resolve) => {
    showTyping();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => { hideTyping(); addMessage("assistant", html, meta); resolve(); }, reduce ? 0 : delay);
  });
}

/* ============================================================
   İlerleme göstergesi
   ============================================================ */
function renderProgress() {
  el.progressRail.innerHTML = "";
  SECTIONS.forEach((s, i) => {
    const step = document.createElement("div");
    step.className = "progress-step" + (i < state.sectionIndex ? " is-done" : i === state.sectionIndex ? " is-active" : "");
    step.title = `${i + 1}. ${s.title}`;
    el.progressRail.appendChild(step);
  });
  const sec = SECTIONS[state.sectionIndex];
  el.progressCurrent.textContent = `${state.sectionIndex + 1}. ${sec.title}`;
  el.progressCount.textContent = `Bölüm ${state.sectionIndex + 1}/${SECTIONS.length}`;
}

/* ============================================================
   Görüşme akışı
   ============================================================ */
function currentSection() { return SECTIONS[state.sectionIndex]; }

async function askCurrentQuestion() {
  const sec = currentSection();

  // Doğrulama bölümü: özel akış
  if (sec.id === "dogrulama") { return renderProfile(); }

  // Bölüm başı tanıtımı
  if (state.questionIndex === 0) {
    addDivider(`Bölüm ${state.sectionIndex + 1} — ${sec.title}`);
    await assistantSay(`<p>${escapeHtml(sec.intro)}</p>`, null, 500);
  }

  const q = sec.questions[state.questionIndex];
  await assistantSay(`<p>${escapeHtml(q)}</p>`);
  renderProgress();
  saveState();
  setComposerEnabled(true);
  el.input.focus();
}

async function handleAnswer(text) {
  const sec = currentSection();
  const key = `${sec.id}#${state.questionIndex}`;
  state.answers[key] = text;
  saveState();

  // Sonraki soruya / bölüme geç
  state.questionIndex += 1;
  if (state.questionIndex >= sec.questions.length) {
    state.sectionIndex += 1;
    state.questionIndex = 0;
  }

  if (state.sectionIndex >= SECTIONS.length) {
    return renderProfile();
  }
  await askCurrentQuestion();
}

/* ============================================================
   Profil özeti (Çalışma Profili taslağı)
   ============================================================ */
function buildProfile() {
  const map = {
    rol: "Kurumsal Rol ve Öncelikler",
    surec: "Yönetim Süreçleri",
    destek: "Dijital Destek Alanları",
    izleme: "İzleme ve Erken Uyarı Alanları",
    iletisim: "İletişim Profili",
    sinir: "Temsil ve Veri Sınırları",
  };
  const out = {};
  for (const sec of SECTIONS) {
    if (!map[sec.id]) continue;
    const lines = sec.questions
      .map((q, i) => ({ q, a: state.answers[`${sec.id}#${i}`] }))
      .filter((x) => x.a && x.a.trim())
      .map((x) => `• ${x.q}\n  ${x.a.trim()}`);
    out[map[sec.id]] = lines.join("\n");
  }
  return out;
}

async function renderProfile() {
  setComposerEnabled(false);
  el.chips.innerHTML = "";
  renderProgress();

  addDivider(`Bölüm ${SECTIONS.length} — Çalışma Profilinin Doğrulanması`);
  await assistantSay(
    `<p>Teşekkürler. Verdiğiniz yanıtlardan <strong>Çalışma Profili taslağınızı</strong> oluşturdum. Lütfen gözden geçirin; düzeltmek istediğiniz bölüm olursa düzenleyebilir, ardından onaylayabilirsiniz.</p>`,
    null, 600
  );

  const profile = buildProfile();
  const card = document.createElement("div");
  card.className = "profile-card";
  let sectionsHtml = "";
  for (const [title, body] of Object.entries(profile)) {
    sectionsHtml += `
      <div class="profile-section">
        <div class="profile-section__title">${escapeHtml(title)}</div>
        <div class="profile-section__body">${body ? escapeHtml(body) : "<em>— yanıt verilmedi —</em>"}</div>
      </div>`;
  }
  card.innerHTML = `
    <h3>${ICONS.doc} Yönetici Çalışma Profili — Taslak</h3>
    ${sectionsHtml}
    <div class="profile-actions">
      <button class="btn btn--primary" id="approveBtn">${ICONS.check} Profili Onayla</button>
      <button class="btn btn--ghost" id="exportBtn">${ICONS.download} JSON indir</button>
      <button class="btn btn--ghost" id="editBtn">Yeniden başla</button>
    </div>
  `;
  el.threadInner.appendChild(card);
  scrollToBottom();

  card.querySelector("#approveBtn").addEventListener("click", async () => {
    card.querySelector(".profile-actions").remove();
    await assistantSay(`<p>${ICONS.check} Profiliniz onaylandı. Bu çerçeve, dijital ikizinizin temel çalışma kuralları olarak kullanılacaktır.</p>`, "Onaylandı", 500);
    state.approved = true; saveState();
  });
  card.querySelector("#exportBtn").addEventListener("click", () => exportProfile(profile));
  card.querySelector("#editBtn").addEventListener("click", resetConversation);
}

function exportProfile(profile) {
  const payload = {
    olusturulma: new Date().toISOString(),
    kaynak: "AkademiQ — GMY Dijital İkiz Görüşmesi",
    profil: profile,
    hamYanitlar: state.answers,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "calisma-profili.json"; a.click();
  URL.revokeObjectURL(url);
}

/* ============================================================
   Composer
   ============================================================ */
function setComposerEnabled(on) {
  el.input.disabled = !on;
  el.send.disabled = !on || !el.input.value.trim();
}

function renderChips() {
  // "Geç" gibi hızlı eylemler — yöneticinin atlamasına izin ver
  el.chips.innerHTML = "";
  if (!state.started || currentSection().id === "dogrulama") return;
  const skip = document.createElement("button");
  skip.type = "button"; skip.className = "chip"; skip.textContent = "Bu soruyu geç";
  skip.addEventListener("click", () => submitAnswer("(geçildi)"));
  el.chips.appendChild(skip);
}

async function submitAnswer(text) {
  if (!text.trim() || el.input.disabled) return;
  if (text !== "(geçildi)") addMessage("user", `<p>${escapeHtml(text)}</p>`);
  else addMessage("user", `<p><em>Bu soru geçildi.</em></p>`);
  el.input.value = "";
  autosize();
  setComposerEnabled(false);
  el.chips.innerHTML = "";
  await handleAnswer(text);
  renderChips();
}

function autosize() {
  el.input.style.height = "auto";
  el.input.style.height = Math.min(el.input.scrollHeight, 140) + "px";
}

/* ============================================================
   Başlatma / sıfırlama
   ============================================================ */
async function startConversation(resume) {
  state.started = true;
  saveState();

  if (!resume) {
    const intro = document.createElement("div");
    intro.className = "intro-card";
    intro.innerHTML = `
      <h2>Dijital İkiz Görüşmesine Hoş Geldiniz</h2>
      <p>Bu görüşme; rolünüzü, çalışma sisteminizi, bilgi ihtiyaçlarınızı ve iletişim tercihlerinizi anlayarak size özel bir dijital ikiz oluşturmak için yapılır.</p>
      <div class="badges">
        <span class="pill">${ICONS.shield} Performans değerlendirmesi değildir</span>
        <span class="pill">${ICONS.user} Kişilik analizi değildir</span>
        <span class="pill">${ICONS.lock} Yalnızca dijital ikiz için kullanılır</span>
      </div>
      <p style="margin:0;font-size:var(--fs-sm)">Görüşme <strong>7 bölümden</strong> oluşur ve yanıtlarınıza göre derinleşir. Hazırsanız başlayalım.</p>
    `;
    el.threadInner.appendChild(intro);
  }

  if (resume) {
    await rehydrate();
  } else {
    await assistantSay(`<p>Merhaba, ben dijital ikiz asistanınızım. Sizi doğru tanıyabilmem için birkaç bölümde sorular soracağım. İlk bölümle başlıyoruz.</p>`, null, 500);
  }
  await askCurrentQuestion();
  renderChips();
}

/* Kayıtlı durumdan geçmişi yeniden çiz */
async function rehydrate() {
  for (let si = 0; si <= state.sectionIndex && si < SECTIONS.length; si++) {
    const sec = SECTIONS[si];
    if (sec.id === "dogrulama") break;
    const upto = si === state.sectionIndex ? state.questionIndex : sec.questions.length;
    for (let qi = 0; qi < upto; qi++) {
      const a = state.answers[`${sec.id}#${qi}`];
      if (a === undefined) continue;
      addMessage("assistant", `<p>${escapeHtml(sec.questions[qi])}</p>`);
      addMessage("user", `<p>${escapeHtml(a)}</p>`);
    }
  }
  renderProgress();
}

function resetConversation() {
  localStorage.removeItem(config.storageKey);
  state.sectionIndex = 0; state.questionIndex = 0; state.answers = {}; state.started = false; state.approved = false;
  el.threadInner.innerHTML = "";
  el.chips.innerHTML = "";
  renderProgress();
  startConversation(false);
}

/* ============================================================
   Tema
   ============================================================ */
function initTheme() {
  const saved = localStorage.getItem("dijital-ikiz:theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = saved || (prefersDark ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", theme);
}
function toggleTheme() {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("dijital-ikiz:theme", next);
}

/* ============================================================
   Olay bağlama
   ============================================================ */
function bindEvents() {
  el.form.addEventListener("submit", (e) => { e.preventDefault(); submitAnswer(el.input.value); });
  el.input.addEventListener("input", () => { autosize(); el.send.disabled = !el.input.value.trim(); });
  el.input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submitAnswer(el.input.value); }
  });
  el.themeToggle.addEventListener("click", toggleTheme);
  el.resetBtn.addEventListener("click", () => {
    if (confirm("Görüşmeyi sıfırlamak istediğinize emin misiniz? Tüm yanıtlar silinecek.")) resetConversation();
  });
}

/* ============================================================
   Init
   ============================================================ */
function init() {
  initTheme();
  bindEvents();
  renderProgress();
  setComposerEnabled(false);
  const resume = loadState();
  startConversation(resume);

  // Service worker (PWA)
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
  }
}

document.addEventListener("DOMContentLoaded", init);
