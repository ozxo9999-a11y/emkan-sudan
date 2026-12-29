/* =====================================================================
   إمكان — منصة المصممين السودانيين
   التطبيق التفاعلي الكامل (Vanilla JS بدون مكتبات ثقيلة)
   ===================================================================== */
(function () {
  "use strict";

  const D = window.EMKAN_DATA;
  const STORAGE_KEY = "emkan_phase1_local_v1";

  /* ---------------- الحالة المحلية (في متصفحك فقط) ---------------- */
  function loadState() {
    const defaults = {
      showDemo: false,
      favorites: [],        // ["service:id", "creator:id", "project:id"]
      localProjects: [],
      localCreators: [],
      localDrafts: []       // {id, type, title, ref, createdAt, text}
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return { ...defaults, ...parsed, showDemo: false };
    } catch {
      return defaults;
    }
  }

  const state = loadState();
  let currentCalcAmount = 250000;
  let currentStageIdx = 0;
  let selectedPkgIdx = 1; // القياسية افتراضياً في صفحة الخدمة
  let lastDraftObj = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* تجاهل أخطاء التخزين المقيد */
    }
  }

  /* ---------------- دوال مساعدة آمنة ---------------- */
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  const num = n => Math.round(Number(n || 0)).toLocaleString("en-US");
  const sdg = n => `<span class="ltr-num">${num(n)}</span> <span>ج.س.</span>`;
  const sdgText = n => `${num(n)} ج.س.`;
  const daysAr = n => {
    const v = Number(n || 0);
    if (v === 1) return "يوم واحد";
    if (v === 2) return "يومان";
    if (v <= 10) return `${v} أيام`;
    return `${v} يوماً`;
  };
  const revsAr = n => {
    const v = Number(n || 0);
    if (v === 1) return "جولة تعديل واحدة";
    if (v === 2) return "جولتا تعديل";
    if (v <= 10) return `${v} جولات تعديل`;
    return `${v} جولة تعديل`;
  };
  const norm = s => String(s || "").toLowerCase()
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/[\u064B-\u0652]/g, "").trim();

  const catObj = id => D.categories.find(c => c.id === id);
  const catName = id => (catObj(id) || {}).name || "غير مصنف";

  const split304030 = price => {
    const p = Math.max(0, Math.round(Number(price || 0)));
    const a = Math.round(p * 0.30);
    const b = Math.round(p * 0.40);
    const c = p - a - b;
    return [a, b, c];
  };
  const commOf = (price, rate = 0.10) => Math.round(Math.max(0, Number(price || 0)) * rate);

  const initials = name => {
    const clean = String(name || "").replace(/^نموذج ملف مصمم\s*·\s*/g, "").trim();
    return clean ? clean.charAt(0) : "إ";
  };

  /* مصادر البيانات مع مراعاة زر إخفاء/إظهار بيانات المثال */
  const visibleCreators = () => [
    ...state.localCreators,
    ...D.real.creators,
    ...(state.showDemo ? D.demo.creators : [])
  ];
  const visibleServices = () => [
    ...D.real.services,
    ...(state.showDemo ? D.demo.services : [])
  ];
  const visibleProjects = () => [
    ...state.localProjects,
    ...D.real.projects,
    ...(state.showDemo ? D.demo.projects : [])
  ];

  const findCreator = id => [...state.localCreators, ...D.real.creators, ...D.demo.creators].find(x => x.id === id);
  const findService = id => [...D.real.services, ...D.demo.services].find(x => x.id === id);
  const findProject = id => [...state.localProjects, ...D.real.projects, ...D.demo.projects].find(x => x.id === id);

  /* أيقونات SVG مضمّنة وخفيفة */
  const ICONS = {
    pen: '<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    deck: '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
    package: '<path d="M16.5 9.4L7.55 4.24"/><path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
    layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>',
    play: '<circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/>',
    brush: '<path d="M9.06 11.9l8.07-8.06a2.85 2.85 0 114.03 4.03l-8.06 8.08"/><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 00-3-3.02z"/>',
    type: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/>',
    spark: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    heart: '<path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>',
    bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>',
    download: '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/>',
    arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 11-2.12-9.36L23 10"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    wallet: '<rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
    fileText: '<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>'
  };
  const icon = (name, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.spark}</svg>`;

  /* الشعار الرسمي بصيغة Vector SVG مطابقة لدليل الهوية البصرية */
  const brandLogoSvg = (cls = "brand-mark") => `
    <svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">
      <path d="M10 10H80L64 26H26V72L10 88V10Z" fill="#D4AF37"/>
      <path d="M18 90L34 74H64V90H18Z" fill="#D4AF37"/>
      <path d="M72 34L90 16V68H72V34Z" fill="#6C4CFF"/>
      <rect x="72" y="74" width="18" height="16" fill="#6C4CFF"/>
    </svg>`;

  /* أغلفة SVG خفيفة مخصصة لكل مجال — بدون تنزيل صور ثقيلة */
  const PAL = {
    gold: ["#161835", "#D4AF37", "#6C4CFF", "#F0D36B"],
    purple: ["#151633", "#6C4CFF", "#D4AF37", "#A491FF"],
    teal: ["#121A34", "#38C793", "#6C4CFF", "#D4AF37"],
    ember: ["#1D1634", "#E5984F", "#6C4CFF", "#D4AF37"],
    violet: ["#1A1B3A", "#6C4CFF", "#D4AF37", "#8A71FF"]
  };
  const CAT_ART_KIND = {
    graphic: "poster", identity: "logo", social: "poster", presentation: "deck",
    packaging: "pack", uiux: "ui", motion: "motion", illustration: "illus",
    calligraphy: "calligraphy", other: "pattern"
  };

  function artSvg(kind, palette = "gold", seed = 1) {
    const [bg, a, b, c] = PAL[palette] || PAL.gold;
    const nodes = Array.from({ length: 8 }, (_, i) => {
      const x = 24 + ((i * 53 + seed * 19) % 352);
      const y = 20 + ((i * 37 + seed * 13) % 185);
      return [x, y];
    });
    const lines = nodes.slice(0, 6).map((p, i) => {
      const n = nodes[i + 1];
      return `<line x1="${p[0]}" y1="${p[1]}" x2="${n[0]}" y2="${n[1]}" stroke="${b}" stroke-opacity="0.28" stroke-width="1"/>`;
    }).join("");
    const dots = nodes.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i % 3 === 0 ? 3 : 2}" fill="${i % 2 === 0 ? a : b}" opacity="0.65"/>`).join("");

    const scenes = {
      logo: `
        <path d="M136 52H238L216 74H158V148L136 170V52Z" fill="${a}" fill-opacity="0.95"/>
        <path d="M148 176L170 154H214V176H148Z" fill="${a}" fill-opacity="0.88"/>
        <path d="M226 86L252 60V146H226V86Z" fill="${b}"/>
        <rect x="226" y="154" width="26" height="22" fill="${b}"/>`,
      poster: `
        <rect x="115" y="28" width="170" height="194" rx="10" fill="#232652" stroke="${a}" stroke-opacity="0.55" stroke-width="2"/>
        <rect x="135" y="48" width="130" height="72" rx="6" fill="${b}" fill-opacity="0.28"/>
        <circle cx="200" cy="84" r="22" fill="${a}" fill-opacity="0.9"/>
        <rect x="135" y="136" width="96" height="10" rx="5" fill="#F5F6FA" fill-opacity="0.85"/>
        <rect x="135" y="154" width="120" height="7" rx="3.5" fill="#C2C5E2" fill-opacity="0.5"/>
        <rect x="135" y="182" width="64" height="20" rx="6" fill="${a}"/>`,
      pack: `
        <polygon points="145,76 205,52 260,76 200,100" fill="${c}" fill-opacity="0.85"/>
        <polygon points="145,76 200,100 200,188 145,164" fill="${a}" fill-opacity="0.72"/>
        <polygon points="260,76 200,100 200,188 260,164" fill="${b}" fill-opacity="0.7"/>
        <line x1="200" y1="100" x2="200" y2="188" stroke="#0E0F1F" stroke-opacity="0.35" stroke-width="2"/>`,
      deck: `
        <rect x="78" y="46" width="244" height="156" rx="12" fill="#232652" stroke="${a}" stroke-opacity="0.55" stroke-width="2"/>
        <rect x="102" y="70" width="96" height="10" rx="5" fill="${a}"/>
        <rect x="102" y="90" width="130" height="7" rx="3.5" fill="#C2C5E2" fill-opacity="0.55"/>
        <rect x="102" y="138" width="22" height="42" rx="4" fill="${b}"/>
        <rect x="134" y="122" width="22" height="58" rx="4" fill="${a}"/>
        <rect x="166" y="108" width="22" height="72" rx="4" fill="#38C793"/>
        <circle cx="268" cy="140" r="32" fill="none" stroke="${b}" stroke-width="12" stroke-dasharray="120 82"/>`,
      ui: `
        <rect x="148" y="22" width="104" height="206" rx="18" fill="#0E0F1F" stroke="${a}" stroke-opacity="0.7" stroke-width="2"/>
        <rect x="160" y="42" width="80" height="36" rx="8" fill="${b}" fill-opacity="0.35"/>
        <rect x="160" y="88" width="80" height="12" rx="4" fill="${a}" fill-opacity="0.85"/>
        <rect x="160" y="110" width="56" height="8" rx="4" fill="#C2C5E2" fill-opacity="0.45"/>
        <rect x="160" y="132" width="80" height="48" rx="8" fill="#252855" stroke="${b}" stroke-opacity="0.5"/>
        <rect x="160" y="190" width="80" height="22" rx="7" fill="${a}"/>`,
      motion: `
        <rect x="78" y="48" width="244" height="148" rx="14" fill="#232652" stroke="${b}" stroke-opacity="0.65" stroke-width="2"/>
        <circle cx="200" cy="122" r="34" fill="${a}" fill-opacity="0.92"/>
        <polygon points="191,106 220,122 191,138" fill="#121329"/>
        <line x1="98" y1="214" x2="302" y2="214" stroke="#34386A" stroke-width="6" stroke-linecap="round"/>
        <line x1="98" y1="214" x2="216" y2="214" stroke="${a}" stroke-width="6" stroke-linecap="round"/>`,
      illus: `
        <circle cx="268" cy="72" r="28" fill="${a}" fill-opacity="0.85"/>
        <path d="M40 198 Q130 110 215 162 T360 132 L360 250 L40 250 Z" fill="${b}" fill-opacity="0.45"/>
        <path d="M40 212 Q160 142 260 196 T360 176 L360 250 L40 250 Z" fill="${a}" fill-opacity="0.4"/>
        <path d="M40 226 Q140 185 250 222 T360 208 L360 250 L40 250 Z" fill="#0E0F1F" fill-opacity="0.65"/>`,
      calligraphy: `
        <path d="M90 165 C140 60, 210 185, 255 100 C275 62, 308 82, 315 128" fill="none" stroke="${a}" stroke-width="10" stroke-linecap="round"/>
        <path d="M126 178 C165 166, 222 162, 278 176" fill="none" stroke="${b}" stroke-width="6" stroke-linecap="round"/>
        <circle cx="195" cy="64" r="7" fill="${a}"/>
        <circle cx="216" cy="64" r="7" fill="${a}"/>
        <rect x="278" y="128" width="12" height="12" transform="rotate(45 284 134)" fill="${b}"/>`,
      pattern: `
        <polygon points="200,38 258,72 258,140 200,174 142,140 142,72" fill="none" stroke="${a}" stroke-width="2.5"/>
        <polygon points="200,58 240,82 240,130 200,154 160,130 160,82" fill="${b}" fill-opacity="0.25" stroke="${b}" stroke-width="2"/>
        <circle cx="200" cy="106" r="14" fill="${a}"/>
        <line x1="88" y1="205" x2="312" y2="205" stroke="${a}" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="8 8"/>`
    };

    return `<svg viewBox="0 0 400 250" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="400" height="250" fill="${bg}"/>
      <rect x="14" y="14" width="372" height="222" fill="none" stroke="${a}" stroke-opacity="0.16" stroke-width="1"/>
      ${lines}${dots}
      ${scenes[kind] || scenes.pattern}
    </svg>`;
  }

  /* شارة مصدر البيانات الصادقة */
  const originBadge = rec => {
    if (!rec) return "";
    if (rec.origin === "real") return `<span class="badge badge-real">ملف حقيقي</span>`;
    if (rec.origin === "local") return `<span class="badge badge-local">مسودة محلية</span>`;
    return `<span class="badge badge-demo">مثال</span>`;
  };

  /* زر المفضلة */
  const isFav = (kind, id) => state.favorites.includes(`${kind}:${id}`);
  const favBtn = (kind, id, label) => {
    const active = isFav(kind, id);
    return `<button type="button" class="fav-btn ${active ? "active" : ""}" data-fav="${kind}:${esc(id)}"
      aria-label="${active ? "إزالة من المحفوظات" : "حفظ"}: ${esc(label)}" aria-pressed="${active}">
      ${icon("heart", "ic-sm")}
    </button>`;
  };

  /* الإشعار السريع (Toast) */
  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  /* إظهار/إخفاء المودال */
  function openModal(title, bodyHtml) {
    const root = document.getElementById("modal-root");
    root.innerHTML = `<div class="modal-wrap" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-backdrop" data-close-modal></div>
      <div class="modal-card">
        <div class="modal-head">
          <h3>${esc(title)}</h3>
          <button type="button" class="icon-action" data-close-modal aria-label="إغلاق النافذة">${icon("x")}</button>
        </div>
        <div>${bodyHtml}</div>
      </div>
    </div>`;
    document.body.style.overflow = "hidden";
  }
  function closeModal() {
    document.getElementById("modal-root").innerHTML = "";
    document.body.style.overflow = "";
  }

  /* نسخ النص مع بديل للمتصفحات القديمة */
  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error("no clipboard");
      }
      toast("تم نسخ المسودة بنجاح");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      toast("تم نسخ المسودة بنجاح");
    }
  }

  /* تنزيل المسودة كملف نصي حقيقي */
  function downloadText(filename, text) {
    const blob = new Blob(["\uFEFF" + text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("بدأ تنزيل المسودة");
  }

  /* ---------------- مكونات البطاقات ---------------- */
  function serviceCard(s) {
    const c = findCreator(s.creatorId);
    const base = s.packages[0];
    return `<article class="card">
      <div class="card-media">
        <a href="#/service/${esc(s.id)}" aria-label="${esc(s.title)}">
          ${artSvg(CAT_ART_KIND[s.category] || "pattern", s.palette, s.seed)}
        </a>
        <div class="card-media-badges">
          ${originBadge(s)}
          <span class="badge badge-cat">${esc(catName(s.category))}</span>
        </div>
        ${favBtn("service", s.id, s.title)}
      </div>
      <div class="card-body">
        <h3 class="card-title"><a href="#/service/${esc(s.id)}">${esc(s.title)}</a></h3>
        <p class="card-desc">${esc(s.description)}</p>
        ${c ? `<div class="xs muted" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          ${icon("pin", "ic-sm")} <span>${esc(c.city)}</span> · <span>${esc(daysAr(base.days))}</span> · <span>${esc(revsAr(base.revisions))}</span>
        </div>` : ""}
        <div class="card-footer">
          <div class="price-tag"><small>تبدأ من </small>${sdg(base.price)}</div>
          <a class="btn btn-sm btn-outline-gold" href="#/service/${esc(s.id)}">عرض الباقات</a>
        </div>
      </div>
    </article>`;
  }

  function creatorCard(c) {
    return `<article class="card">
      <div class="card-body">
        <div class="row-between" style="align-items:flex-start">
          <div class="creator-row">
            <div class="avatar" aria-hidden="true">${esc(initials(c.name))}</div>
            <div>
              <h3 class="card-title"><a href="#/creator/${esc(c.id)}">${esc(c.name)}</a></h3>
              <div class="xs muted" style="display:flex;align-items:center;gap:6px;margin-top:2px">
                ${icon("pin", "ic-sm")} <span>${esc(c.city)}</span>
              </div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            ${originBadge(c)}
          </div>
        </div>
        <p style="font-weight:700;color:var(--gold-bright);font-size:0.94rem">${esc(c.title)}</p>
        <p class="card-desc">${esc(c.bio)}</p>
        <div class="tags-row">
          <span class="badge badge-cat">${esc(catName(c.specialty))}</span>
          ${(c.skills || []).slice(0, 3).map(sk => `<span class="tag">${esc(sk)}</span>`).join("")}
        </div>
        <div class="card-footer">
          <div class="price-tag"><small>تبدأ من </small>${sdg(c.startingPrice || 0)}</div>
          <div style="display:flex;gap:8px;align-items:center">
            <button type="button" class="icon-action" style="width:38px;height:38px;${isFav("creator", c.id) ? "border-color:var(--gold);color:var(--gold-bright)" : ""}"
              data-fav="creator:${esc(c.id)}" aria-label="حفظ ${esc(c.name)}" aria-pressed="${isFav("creator", c.id)}">
              ${icon("heart", "ic-sm")}
            </button>
            <a class="btn btn-sm btn-ghost" href="#/creator/${esc(c.id)}">البروفايل</a>
          </div>
        </div>
      </div>
    </article>`;
  }

  function projectCard(p) {
    return `<article class="card">
      <div class="card-body">
        <div class="row-between">
          <div class="tags-row">
            ${originBadge(p)}
            <span class="badge badge-cat">${esc(catName(p.category))}</span>
          </div>
          <button type="button" class="icon-action" style="width:36px;height:36px;${isFav("project", p.id) ? "border-color:var(--gold);color:var(--gold-bright)" : ""}"
            data-fav="project:${esc(p.id)}" aria-label="حفظ المشروع ${esc(p.title)}" aria-pressed="${isFav("project", p.id)}">
            ${icon("heart", "ic-sm")}
          </button>
        </div>
        <h3 class="card-title"><a href="#/project/${esc(p.id)}">${esc(p.title)}</a></h3>
        <p class="card-desc">${esc(p.description)}</p>
        <div class="xs muted" style="display:flex;flex-wrap:wrap;gap:12px">
          <span style="display:inline-flex;align-items:center;gap:4px">${icon("pin", "ic-sm")} ${esc(p.city)}</span>
          <span style="display:inline-flex;align-items:center;gap:4px">${icon("clock", "ic-sm")} المدة: ${esc(daysAr(p.deadlineDays))}</span>
        </div>
        <div class="tags-row">
          ${(p.skills || []).map(sk => `<span class="tag">${esc(sk)}</span>`).join("")}
        </div>
        <div class="card-footer">
          <div class="price-tag"><small>الميزانية: </small>${sdg(p.budgetMin)} – ${sdg(p.budgetMax)}</div>
          <a class="btn btn-sm btn-gold" href="#/project/${esc(p.id)}">تفاصيل وعرض</a>
        </div>
      </div>
    </article>`;
  }

  /* ---------------- الهيكل المشترك (Header + Notice + Footer) ---------------- */
  function shell(route, innerHtml) {
    const navItems = [
      ["home", "الرئيسية", "#/"],
      ["services", "الخدمات", "#/services"],
      ["creators", "المصممون", "#/creators"],
      ["projects", "المشاريع", "#/projects"],
      ["journey", "رحلة المشروع", "#/journey"],
      ["payments", "الدفع والعمولة", "#/payments"],
      ["about", "عن إمكان", "#/about"]
    ];
    const activeKey = ({ service: "services", creator: "creators", project: "projects" })[route] || route;
    const savedTotal = state.favorites.length + state.localDrafts.length;

    return `
      <div class="notice-bar">
        <div class="wrap notice-bar-inner">
          <div class="notice-bar-text">
            ${icon("info", "ic-sm")}
            <span><strong>المرحلة الأولى:</strong> الدفع يدوي بتحويل محلي ووساطة بشرية · لا توجد تقييمات أو أرقام وهمية · نسخة الإطلاق النظيفة (بدون بيانات مثال)</span>
          </div>
        </div>
      </div>

      <header class="site-header">
        <div class="wrap header-inner">
          <a class="brand" href="#/" aria-label="إمكان — الرئيسية">
            ${brandLogoSvg()}
            <span class="brand-text">
              <span class="brand-ar">إمكان</span>
              <span class="brand-en latin-wordmark">EMKAN</span>
            </span>
          </a>

          <nav class="nav-desktop" aria-label="التنقل الرئيسي">
            ${navItems.map(([k, label, href]) =>
              `<a class="nav-link ${activeKey === k ? "active" : ""}" href="${href}">${label}</a>`
            ).join("")}
          </nav>

          <div class="header-actions">
            <a class="icon-action" href="#/saved" aria-label="المحفوظات والمسودات المحلية (${savedTotal})">
              ${icon("bookmark")}
              ${savedTotal > 0 ? `<span class="count-dot">${savedTotal}</span>` : ""}
            </a>
            <a class="btn btn-sm btn-gold header-cta" href="#/forms/post-project">انشر مشروعاً</a>
            <button type="button" id="open-menu-btn" class="icon-action menu-btn" aria-label="فتح القائمة">
              ${icon("menu")}
            </button>
          </div>
        </div>
      </header>

      <div id="mobile-drawer" class="mobile-drawer" aria-hidden="true">
        <div class="mobile-backdrop" data-close-drawer></div>
        <aside class="mobile-panel" aria-label="قائمة الموبايل">
          <div class="mobile-panel-head">
            <a class="brand" href="#/" data-close-drawer>
              ${brandLogoSvg()}
              <span class="brand-text">
                <span class="brand-ar">إمكان</span>
                <span class="brand-en latin-wordmark">EMKAN</span>
              </span>
            </a>
            <button type="button" class="icon-action" data-close-drawer aria-label="إغلاق القائمة">${icon("x")}</button>
          </div>
          <nav class="mobile-nav">
            ${navItems.map(([k, label, href]) =>
              `<a class="${activeKey === k ? "active" : ""}" href="${href}" data-close-drawer>${label}</a>`
            ).join("")}
            <a class="${activeKey === "saved" ? "active" : ""}" href="#/saved" data-close-drawer>المحفوظات والمسودات (${savedTotal})</a>
            <a class="${activeKey === "forms" ? "active" : ""}" href="#/forms/join-designer" data-close-drawer>انضم كمصمم</a>
          </nav>
          <div class="mobile-drawer-footer">
            <a class="btn btn-gold btn-block" href="#/forms/post-project" data-close-drawer>انشر مشروعاً مجاناً</a>
          </div>
        </aside>
      </div>

      <main id="main-content" tabindex="-1">${innerHtml}</main>

      <footer class="site-footer">
        <div class="wrap">
          <div class="footer-grid">
            <div>
              <a class="brand" href="#/" style="margin-bottom:12px">
                ${brandLogoSvg()}
                <span class="brand-text">
                  <span class="brand-ar">إمكان</span>
                  <span class="brand-en latin-wordmark">EMKAN</span>
                </span>
              </a>
              <p class="muted small" style="max-width:42ch;line-height:1.7">
                منصة عمل حر موجهة للمصممين السودانيين في 10 مجالات تصميمية فقط في المرحلة الأولى. الإمكان حين يصبح واقعاً — بدون تقييمات وهمية وبوساطة بشرية واضحة.
              </p>
            </div>
            <div>
              <h4>المنصة</h4>
              <ul class="footer-links">
                <li><a href="#/services">استكشاف الخدمات</a></li>
                <li><a href="#/creators">دليل المصممين</a></li>
                <li><a href="#/projects">المشاريع المفتوحة</a></li>
                <li><a href="#/saved">المحفوظات والمسودات</a></li>
              </ul>
            </div>
            <div>
              <h4>الشفافية والدفع</h4>
              <ul class="footer-links">
                <li><a href="#/journey">رحلة المشروع (8 مراحل)</a></li>
                <li><a href="#/payments">الدفع 30/40/30 والعمولة 10%</a></li>
                <li><a href="#/about">عن إمكان والهوية البصرية</a></li>
              </ul>
            </div>
            <div>
              <h4>ابدأ الآن (نماذج مسودات)</h4>
              <ul class="footer-links">
                <li><a href="#/forms/order">نموذج طلب خدمة</a></li>
                <li><a href="#/forms/post-project">نشر مشروع جديد</a></li>
                <li><a href="#/forms/proposal">تقديم عرض مجاني</a></li>
                <li><a href="#/forms/join-designer">انضم كمصمم</a></li>
              </ul>
            </div>
          </div>
          <div class="footer-bottom">
            <span>© 2026 إمكان — منصة المصممين السودانيين (${esc(D.brand.slogan)})</span>
            <span>النسخة الأولى تعمل كواجهة أمامية — لا تُرسل بيانات لخادم خارجي</span>
          </div>
        </div>
      </footer>
    `;
  }

  /* =====================================================================
     الصفحة 1: الرئيسية
     ===================================================================== */
  function homePage() {
    const svc = visibleServices();
    const cre = visibleCreators();
    const pro = visibleProjects();
    const realCreatorsCount = D.real.creators.length;
    const featuredServices = svc.slice(0, 6);
    const featuredCreators = cre.slice(0, 4);

    return `
      <section class="hero">
        <svg class="hero-constellation" viewBox="0 0 1200 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <g stroke="#6C4CFF" stroke-opacity="0.28" stroke-width="1">
            <line x1="80" y1="90" x2="210" y2="140"/>
            <line x1="210" y1="140" x2="340" y2="70"/>
            <line x1="210" y1="140" x2="290" y2="270"/>
            <line x1="900" y1="90" x2="1040" y2="160"/>
            <line x1="1040" y1="160" x2="1120" y2="80"/>
            <line x1="1040" y1="160" x2="960" y2="310"/>
            <line x1="960" y1="310" x2="1110" y2="410"/>
            <line x1="120" y1="420" x2="290" y2="270"/>
            <line x1="120" y1="420" x2="260" y2="470"/>
          </g>
          <g stroke="#D4AF37" stroke-opacity="0.22" stroke-width="1">
            <line x1="340" y1="70" x2="480" y2="120"/>
            <line x1="820" y1="220" x2="960" y2="310"/>
          </g>
          <g>
            <circle cx="80" cy="90" r="3" fill="#D4AF37" opacity="0.7"/>
            <circle cx="210" cy="140" r="4" fill="#6C4CFF" opacity="0.8"/>
            <circle cx="340" cy="70" r="3" fill="#D4AF37" opacity="0.75"/>
            <circle cx="290" cy="270" r="3.5" fill="#6C4CFF" opacity="0.65"/>
            <circle cx="120" cy="420" r="3" fill="#D4AF37" opacity="0.6"/>
            <circle cx="260" cy="470" r="2.5" fill="#6C4CFF" opacity="0.6"/>
            <circle cx="480" cy="120" r="2.5" fill="#D4AF37" opacity="0.5"/>
            <circle cx="900" cy="90" r="3" fill="#D4AF37" opacity="0.7"/>
            <circle cx="1040" cy="160" r="4.5" fill="#6C4CFF" opacity="0.85"/>
            <circle cx="1120" cy="80" r="3" fill="#D4AF37" opacity="0.7"/>
            <circle cx="960" cy="310" r="3.5" fill="#D4AF37" opacity="0.75"/>
            <circle cx="1110" cy="410" r="3" fill="#6C4CFF" opacity="0.7"/>
            <circle cx="820" cy="220" r="2.5" fill="#6C4CFF" opacity="0.6"/>
          </g>
        </svg>

        <div class="wrap">
          <div class="hero-grid">
            <div class="open-frame">
              <div class="hero-eyebrow">${icon("spark", "ic-sm")} <span>إمكان — منصة المصممين السودانيين</span></div>
              <h1>حوّل فكرتك إلى <span class="accent">واقع تصميمي</span> مع مصممين سودانيين</h1>
              <p class="hero-lead">
                مساحة عمل حر عربية بُنيت لتناسب واقع السودان: 10 مجالات تصميمية مركّزة، دفع محلي على 3 دفعات (30/40/30) بوساطة بشرية، وعمولة إطلاق 10% فقط — بدون بيانات أو تقييمات وهمية.
              </p>

              <form id="hero-search-form" class="hero-search" role="search">
                <div class="hero-search-input">
                  ${icon("search")}
                  <label class="sr-only" for="hero-q">ابحث عن خدمة تصميم</label>
                  <input id="hero-q" name="q" type="search" placeholder="مثال: شعار، تغليف، عرض تقديمي، واجهة تطبيق...">
                </div>
                <label class="sr-only" for="hero-cat">اختر المجال</label>
                <select id="hero-cat" name="cat">
                  <option value="">كل المجالات (10)</option>
                  ${D.categories.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}
                </select>
                <button type="submit" class="btn btn-gold">ابحث</button>
              </form>

              <div class="hero-ctas">
                <a class="btn btn-purple" href="#/services">استكشف الخدمات</a>
                <a class="btn btn-outline-gold" href="#/forms/post-project">انشر مشروعاً مجاناً</a>
                <a class="btn btn-ghost" href="#/forms/join-designer">انضم كمصمم</a>
              </div>
            </div>

            <div class="concept-card" aria-label="فلسفة إمكان البصرية: من الإمكان إلى الواقع">
              <svg class="concept-svg" viewBox="0 0 360 220" aria-hidden="true">
                <!-- نقاط متناثرة -->
                <circle cx="34" cy="64" r="4" fill="#6C4CFF"/>
                <circle cx="62" cy="118" r="3" fill="#D4AF37"/>
                <circle cx="48" cy="164" r="4.5" fill="#6C4CFF" opacity="0.7"/>
                <circle cx="88" cy="82" r="3" fill="#D4AF37" opacity="0.8"/>
                <!-- اتصال الشبكة -->
                <g stroke="#6C4CFF" stroke-opacity="0.55" stroke-width="1.5">
                  <line x1="34" y1="64" x2="132" y2="82"/>
                  <line x1="62" y1="118" x2="152" y2="128"/>
                  <line x1="48" y1="164" x2="140" y2="162"/>
                  <line x1="88" y1="82" x2="152" y2="128"/>
                  <line x1="132" y1="82" x2="188" y2="66"/>
                  <line x1="152" y1="128" x2="188" y2="152"/>
                  <line x1="140" y1="162" x2="215" y2="152"/>
                </g>
                <g stroke="#D4AF37" stroke-opacity="0.6" stroke-width="1.5">
                  <line x1="132" y1="82" x2="152" y2="128"/>
                  <line x1="188" y1="66" x2="246" y2="56"/>
                  <line x1="188" y1="152" x2="250" y2="168"/>
                </g>
                <circle cx="132" cy="82" r="5" fill="#D4AF37"/>
                <circle cx="152" cy="128" r="5" fill="#6C4CFF"/>
                <circle cx="140" cy="162" r="4" fill="#D4AF37"/>
                <circle cx="188" cy="66" r="4.5" fill="#6C4CFF"/>
                <circle cx="188" cy="152" r="4.5" fill="#D4AF37"/>
                <!-- التحول إلى شعار إمكان الهندسي -->
                <g transform="translate(238,52)">
                  <path d="M8 8H74L59 23H23V66L8 81V8Z" fill="#D4AF37"/>
                  <path d="M15 84L30 69H59V84H15Z" fill="#D4AF37"/>
                  <path d="M67 30L84 13V63H67V30Z" fill="#6C4CFF"/>
                  <rect x="67" y="69" width="17" height="15" fill="#6C4CFF"/>
                </g>
                <text x="56" y="205" fill="#C2C5E2" font-family="Tajawal, sans-serif" font-size="13" text-anchor="middle">إمكان</text>
                <text x="166" y="205" fill="#C2C5E2" font-family="Tajawal, sans-serif" font-size="13" text-anchor="middle">اتصال</text>
                <text x="280" y="205" fill="#E8C759" font-family="Tajawal, sans-serif" font-size="13" font-weight="800" text-anchor="middle">واقع</text>
              </svg>
              <div class="concept-steps">
                <div class="concept-step"><strong>30 / 40 / 30</strong><span>دفع محلي مرحلي</span></div>
                <div class="concept-step"><strong>10% فقط</strong><span>عمولة المنصة</span></div>
                <div class="concept-step"><strong>مجاني</strong><span>التقديم للمصممين</span></div>
              </div>
            </div>
          </div>

          <div class="honest-strip" aria-label="الأرقام المعروضة حالياً">
            <div class="stat-tile">
              <span class="stat-value">10</span>
              <span class="stat-label">مجالات تصميمية فقط (المرحلة الأولى)</span>
            </div>
            <div class="stat-tile">
              <span class="stat-value">${realCreatorsCount}</span>
              <span class="stat-label">مصمم حقيقي مسجّل فعلياً${state.localCreators.length ? ` (+ ${state.localCreators.length} محلي)` : ""}</span>
            </div>
            <div class="stat-tile">
              <span class="stat-value">${svc.length}</span>
              <span class="stat-label">${state.showDemo ? "خدمة معروضة (معلّمة مثال)" : "خدمة حقيقية معروضة حالياً"}</span>
            </div>
            <div class="stat-tile">
              <span class="stat-value">${pro.length}</span>
              <span class="stat-label">${state.showDemo ? "مشروع معروض (معلّم مثال / محلي)" : "مشروع مفتوح فعلي أو محلي"}</span>
            </div>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="wrap">
          <div class="section-head">
            <div>
              <h2>المجالات العشرة في المرحلة الأولى</h2>
              <p class="section-sub">تركيز كامل على التصميم الجرافيكي والرقمي — لا توجد خدمات عمارة أو هندسة في هذه المرحلة.</p>
            </div>
            <a class="btn btn-sm btn-ghost" href="#/services">عرض جميع الخدمات</a>
          </div>
          <div class="cats-grid">
            ${D.categories.map(c => {
              const sCount = svc.filter(s => s.category === c.id).length;
              const pCount = pro.filter(p => p.category === c.id).length;
              return `<a class="cat-card" href="#/services?cat=${esc(c.id)}">
                <div class="cat-icon">${icon(c.icon)}</div>
                <span class="cat-name">${esc(c.name)}</span>
                <span class="cat-meta">${sCount} خدمة · ${pCount} مشروع</span>
              </a>`;
            }).join("")}
          </div>
        </div>
      </section>

      <section class="section section-alt">
        <div class="wrap">
          <div class="section-head">
            <div>
              <h2>خدمات مميزة ${state.showDemo ? '<span class="badge badge-demo" style="vertical-align:middle;margin-inline-start:6px">بيانات مثال</span>' : ""}</h2>
              <p class="section-sub">كل خدمة تتضمن 3 باقات واضحة بالجنيه السوداني (أساسية، قياسية، احترافية) مع مدة التسليم وعدد التعديلات.</p>
            </div>
            <a class="btn btn-sm btn-outline-gold" href="#/services">استكشف كل الخدمات</a>
          </div>
          ${featuredServices.length ? `<div class="cards-grid">${featuredServices.map(serviceCard).join("")}</div>` : `
            <div class="empty-state">
              <div class="empty-icon">${icon("eye")}</div>
              <h3>لا توجد خدمات حقيقية منشورة بعد</h3>
              <p>لم تُنشر خدمات حقيقية بعد في هذه المرحلة. يمكنك نشر مشروعك مباشرة ليصلك رد الفريق والمصممين، أو الانضمام كمصمم.</p>
              <div class="empty-actions">
                <a class="btn btn-ghost" href="#/forms/post-project">انشر مشروعاً جديداً</a>
              </div>
            </div>
          `}
        </div>
      </section>

      <section class="section">
        <div class="wrap">
          <div class="section-head">
            <div>
              <h2>دليل المصممين</h2>
              <p class="section-sub">الملفات المسجّلة فعلياً فقط — بدون أي ملفات أو تقييمات وهمية.</p>
            </div>
            <a class="btn btn-sm btn-ghost" href="#/creators">تصفّح كل المصممين</a>
          </div>
          <div class="cards-grid-2">
            ${featuredCreators.map(creatorCard).join("")}
          </div>
        </div>
      </section>

      <section class="section section-alt">
        <div class="wrap">
          <div class="section-head">
            <div>
              <h2>كيف يمشي مشروعك في 8 مراحل واضحة؟</h2>
              <p class="section-sub">من الطلب الأول وحتى التقييم الحقيقي — لا يبدأ التنفيذ قبل وصول الدفعة الأولى (30%) بوساطة بشرية.</p>
            </div>
            <a class="btn btn-sm btn-outline-gold" href="#/journey">استعرض تفاصيل المراحل</a>
          </div>
          <div class="journey-rail">
            ${D.journeyStages.map(st => `
              <a href="#/journey?stage=${st.num}" class="stage-btn">
                <span class="stage-num">${st.num}</span>
                <span class="stage-label">${esc(st.title)}</span>
              </a>
            `).join("")}
          </div>
        </div>
      </section>

      <section class="section">
        <div class="wrap">
          <div class="panel panel-gold">
            <div class="row-between" style="gap:20px">
              <div style="max-width:62ch" class="stack-sm">
                <span class="badge badge-gold">شفافية الدفع والعمولة</span>
                <h2>تحويل محلي 30/40/30 وعمولة 10% فقط</h2>
                <p class="muted">
                  في المرحلة الأولى يتم الدفع يدوياً بتحويل محلي (بنكك أو تحويل بنكي سوداني) بوساطة بشرية من فريق إمكان. عمولتنا 10% مقابل نحو 15% في مستقل و20% في خمسات وفايفر.
                </p>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:10px">
                <a class="btn btn-gold" href="#/payments">افتح حاسبة الدفعات والمقارنة</a>
                <a class="btn btn-ghost" href="#/projects">تصفّح المشاريع المفتوحة</a>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  /* =====================================================================
     الصفحة 2: استكشاف الخدمات
     ===================================================================== */
  function servicesPage(q) {
    const query = q.get("q") || "";
    const cat = q.get("cat") || "";
    const city = q.get("city") || "";
    const price = q.get("price") || "";
    const sort = q.get("sort") || "default";
    const favOnly = q.get("fav") === "1";

    const all = visibleServices();
    const cities = [...new Set(visibleCreators().map(c => c.city).concat(D.cities))];

    let list = all.filter(s => {
      const c = findCreator(s.creatorId);
      if (cat && s.category !== cat) return false;
      if (city && (!c || c.city !== city)) return false;
      if (favOnly && !isFav("service", s.id)) return false;
      const basePrice = s.packages[0].price;
      if (price === "lt75" && basePrice >= 75000) return false;
      if (price === "75-200" && (basePrice < 75000 || basePrice > 200000)) return false;
      if (price === "gt200" && basePrice <= 200000) return false;
      if (query) {
        const hay = norm([
          s.title, s.description, catName(s.category), c?.name, c?.city,
          ...s.packages.flatMap(p => [p.name, ...p.deliverables])
        ].join(" "));
        if (!hay.includes(norm(query))) return false;
      }
      return true;
    });

    const sorters = {
      default: (a, b) => (a.origin === "demo") - (b.origin === "demo") || a.packages[0].price - b.packages[0].price,
      "price-asc": (a, b) => a.packages[0].price - b.packages[0].price,
      "price-desc": (a, b) => b.packages[0].price - a.packages[0].price,
      "days-asc": (a, b) => a.packages[0].days - b.packages[0].days
    };
    list.sort(sorters[sort] || sorters.default);

    const hasFilters = Boolean(query || cat || city || price || favOnly);

    return `
      <section class="page-head">
        <div class="wrap">
          <div class="crumbs"><a href="#/">الرئيسية</a> <span>/</span> <span>الخدمات</span></div>
          <div class="page-head-row">
            <div>
              <h1>استكشاف الخدمات</h1>
              <p class="section-sub">ابحث وفلتر حسب المجال، المدينة، أو السعر بالجنيه السوداني، وقارن الباقات الثلاث لكل خدمة.</p>
            </div>
            <a class="btn btn-gold" href="#/forms/post-project">لم تجد ما تريد؟ انشر مشروعاً</a>
          </div>
        </div>
      </section>

      <section class="section" style="padding-top:26px">
        <div class="wrap">
          <form id="services-filter-form" class="filter-panel" role="search">
            <div class="filter-grid">
              <div class="field">
                <label for="sf-q">بحث في الخدمات</label>
                <input id="sf-q" name="q" type="search" value="${esc(query)}" placeholder="شعار، بروشور، تغليف، موشن...">
              </div>
              <div class="field">
                <label for="sf-cat">المجال (10 فقط)</label>
                <select id="sf-cat" name="cat">
                  <option value="">كل المجالات</option>
                  ${D.categories.map(c => `<option value="${esc(c.id)}" ${cat === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label for="sf-city">المدينة</label>
                <select id="sf-city" name="city">
                  <option value="">كل المدن</option>
                  ${cities.map(ci => `<option value="${esc(ci)}" ${city === ci ? "selected" : ""}>${esc(ci)}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label for="sf-price">نطاق السعر الأساسي</label>
                <select id="sf-price" name="price">
                  <option value="">كل الأسعار</option>
                  <option value="lt75" ${price === "lt75" ? "selected" : ""}>أقل من 75,000 ج.س.</option>
                  <option value="75-200" ${price === "75-200" ? "selected" : ""}>75,000 – 200,000 ج.س.</option>
                  <option value="gt200" ${price === "gt200" ? "selected" : ""}>أكثر من 200,000 ج.س.</option>
                </select>
              </div>
              <div class="field">
                <label for="sf-sort">ترتيب النتائج</label>
                <select id="sf-sort" name="sort">
                  <option value="default" ${sort === "default" ? "selected" : ""}>الافتراضي</option>
                  <option value="price-asc" ${sort === "price-asc" ? "selected" : ""}>الأقل سعراً</option>
                  <option value="price-desc" ${sort === "price-desc" ? "selected" : ""}>الأعلى سعراً</option>
                  <option value="days-asc" ${sort === "days-asc" ? "selected" : ""}>الأسرع تسليماً</option>
                </select>
              </div>
            </div>
            <div class="row-between" style="margin-top:12px">
              <label class="checkbox-line small">
                <input type="checkbox" name="fav" value="1" ${favOnly ? "checked" : ""}>
                <span>عرض المحفوظات فقط</span>
              </label>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                ${hasFilters ? `<a class="btn btn-sm btn-ghost" href="#/services">${icon("refresh", "ic-sm")} إعادة ضبط الفلاتر</a>` : ""}
                <button type="submit" class="btn btn-sm btn-purple">${icon("search", "ic-sm")} تطبيق البحث</button>
              </div>
            </div>
          </form>

          <div class="results-bar">
            <span>النتائج المعروضة: <strong class="gold-text">${list.length}</strong> ${state.showDemo ? "(تشمل خدمات معلّمة «مثال»)" : "(بيانات حقيقية فقط)"}</span>
            <div class="active-chips">
              ${query ? `<span class="chip">بحث: ${esc(query)}</span>` : ""}
              ${cat ? `<span class="chip">المجال: ${esc(catName(cat))}</span>` : ""}
              ${city ? `<span class="chip">المدينة: ${esc(city)}</span>` : ""}
              ${price ? `<span class="chip">فلتر سعر مفعّل</span>` : ""}
            </div>
          </div>

          ${list.length ? `<div class="cards-grid">${list.map(serviceCard).join("")}</div>` : `
            <div class="empty-state" id="services-empty">
              <div class="empty-icon">${icon("search", "ic-lg")}</div>
              <h3>لا توجد خدمات مطابقة لبحثك</h3>
              <p>
                ${!state.showDemo
                  ? "لا توجد خدمات حقيقية مطابقة لبحثك حالياً. جرّب تعديل الفلاتر أو انشر مشروعك المخصص مجاناً."
                  : "جرّب تقليل كلمات البحث أو تغيير الفلاتر (المجال، المدينة، السعر)، أو انشر مشروعك المخصص مجاناً."}
              </p>
              <div class="empty-actions">
                ${hasFilters ? `<a class="btn btn-gold" href="#/services">مسح كل الفلاتر</a>` : ""}
                ${!state.showDemo ? `` : ""}
                <a class="btn btn-ghost" href="#/forms/post-project">انشر مشروعاً مخصصاً</a>
              </div>
            </div>
          `}
        </div>
      </section>
    `;
  }

  /* =====================================================================
     الصفحة 3: تفاصيل الخدمة و3 باقات بالجنيه السوداني
     ===================================================================== */
  function serviceDetailPage(id) {
    const s = findService(id);
    if (!s) {
      return notFoundPage("الخدمة غير موجودة", "لم نجد هذه الخدمة. قد يكون الرابط غير صحيح.", "#/services", "العودة للخدمات");
    }
    const c = findCreator(s.creatorId);
    const activeIdx = Math.min(Math.max(selectedPkgIdx, 0), s.packages.length - 1);
    const pkg = s.packages[activeIdx];
    const [m1, m2, m3] = split304030(pkg.price);
    const comm = commOf(pkg.price, 0.10);

    return `
      <section class="page-head">
        <div class="wrap">
          <div class="crumbs">
            <a href="#/">الرئيسية</a> <span>/</span>
            <a href="#/services">الخدمات</a> <span>/</span>
            <a href="#/services?cat=${esc(s.category)}">${esc(catName(s.category))}</a> <span>/</span>
            <span>${esc(s.title)}</span>
          </div>
          <div class="page-head-row">
            <div>
              <div class="tags-row" style="margin-top:10px">
                ${originBadge(s)}
                <span class="badge badge-cat">${esc(catName(s.category))}</span>
              </div>
              <h1>${esc(s.title)}</h1>
            </div>
            <button type="button" class="btn btn-sm btn-ghost" data-fav="service:${esc(s.id)}" aria-pressed="${isFav("service", s.id)}">
              ${icon("heart", "ic-sm")} <span>${isFav("service", s.id) ? "محفوظة في المفضلة" : "حفظ الخدمة"}</span>
            </button>
          </div>
        </div>
      </section>

      <section class="section" style="padding-top:26px">
        <div class="wrap">
          ${s.origin === "demo" ? `<div class="callout callout-gold" style="margin-bottom:20px">
            ${icon("info")}
            <div><strong>تنبيه شفافية:</strong> هذه الخدمة وباقاتها وأسعارها هي <strong>بيانات مثال توضيحية</strong> لشرح طريقة عمل منصة إمكان ولا تمثل عرضاً تعاقدياً نشطاً.</div>
          </div>` : ""}

          <div class="detail-layout">
            <div class="stack">
              <div class="panel">
                <div class="art-frame">${artSvg(CAT_ART_KIND[s.category] || "pattern", s.palette, s.seed)}</div>
                <h2>وصف الخدمة</h2>
                <p class="muted" style="margin-top:10px;line-height:1.8">${esc(s.description)}</p>
              </div>

              <div class="panel">
                <h2 style="margin-bottom:14px">مقارنة واضحة بين الباقات الثلاث</h2>
                <div class="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>وجه المقارنة</th>
                        ${s.packages.map((p, i) => `<th ${i === activeIdx ? 'style="color:#fff"' : ""}>${esc(p.name)}</th>`).join("")}
                      </tr>
                    </thead>
                    <tbody>
                      <tr class="highlight-row">
                        <td>السعر بالجنيه السوداني</td>
                        ${s.packages.map(p => `<td><strong>${sdg(p.price)}</strong></td>`).join("")}
                      </tr>
                      <tr>
                        <td>مدة التسليم</td>
                        ${s.packages.map(p => `<td>${esc(daysAr(p.days))}</td>`).join("")}
                      </tr>
                      <tr>
                        <td>عدد التعديلات</td>
                        ${s.packages.map(p => `<td><strong>${esc(revsAr(p.revisions))}</strong></td>`).join("")}
                      </tr>
                      <tr>
                        <td>صيغ الملفات</td>
                        ${s.packages.map(p => `<td>${esc(p.sourceFiles)}</td>`).join("")}
                      </tr>
                      <tr>
                        <td>المخرجات المشمولة</td>
                        ${s.packages.map(p => `<td><ul style="margin:0;padding-inline-start:18px;color:var(--muted)">${p.deliverables.map(d => `<li>${esc(d)}</li>`).join("")}</ul></td>`).join("")}
                      </tr>
                      <tr>
                        <td>الدفعة الأولى (30%)</td>
                        ${s.packages.map(p => `<td>${sdg(split304030(p.price)[0])}</td>`).join("")}
                      </tr>
                      <tr>
                        <td>الدفعة الثانية (40%)</td>
                        ${s.packages.map(p => `<td>${sdg(split304030(p.price)[1])}</td>`).join("")}
                      </tr>
                      <tr>
                        <td>الدفعة الأخيرة (30%)</td>
                        ${s.packages.map(p => `<td>${sdg(split304030(p.price)[2])}</td>`).join("")}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              ${c ? `<div class="panel">
                <h2 style="margin-bottom:14px">المصمم مقدم الخدمة</h2>
                <div class="row-between" style="gap:14px">
                  <div class="creator-row">
                    <div class="avatar avatar-lg">${esc(initials(c.name))}</div>
                    <div>
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                        <h3><a href="#/creator/${esc(c.id)}">${esc(c.name)}</a></h3>
                        ${originBadge(c)}
                      </div>
                      <p class="small muted">${esc(c.title)} · ${esc(c.city)}</p>
                      <p class="xs muted-2" style="margin-top:4px">لا توجد تقييمات أو أعداد طلبات مسجّلة بعد (التزام بالشفافية).</p>
                    </div>
                  </div>
                  <a class="btn btn-sm btn-ghost" href="#/creator/${esc(c.id)}">عرض البروفايل والمعرض</a>
                </div>
              </div>` : ""}
            </div>

            <aside class="panel panel-gold panel-sticky" aria-label="اختيار باقة الخدمة">
              <div class="pkg-tabs" role="tablist" aria-label="الباقات الثلاث">
                ${s.packages.map((p, i) => `
                  <button type="button" role="tab" class="pkg-tab ${i === activeIdx ? "active" : ""}"
                    aria-selected="${i === activeIdx}" data-select-pkg="${i}">${esc(p.name)}</button>
                `).join("")}
              </div>

              <div class="pkg-price-box">
                <span class="muted small">باقة <strong style="color:#fff">${esc(pkg.name)}</strong></span>
                <div class="pkg-price">${sdg(pkg.price)}</div>
              </div>

              <div class="pkg-meta-row">
                <div class="mini-stat"><span>مدة التسليم</span><strong>${esc(daysAr(pkg.days))}</strong></div>
                <div class="mini-stat"><span>عدد التعديلات</span><strong>${esc(revsAr(pkg.revisions))}</strong></div>
              </div>

              <ul class="check-list">
                ${pkg.deliverables.map(d => `<li>${icon("check", "ic-sm")} <span>${esc(d)}</span></li>`).join("")}
                <li>${icon("check", "ic-sm")} <span>الملفات: ${esc(pkg.sourceFiles)}</span></li>
              </ul>

              <div class="split-mini">
                <div class="xs muted">توزيع الدفع المحلي على 3 دفعات (30/40/30):</div>
                <div class="split-bar" aria-hidden="true"><span></span><span></span><span></span></div>
                <div class="split-legend">
                  <div><span class="muted-2">أولى 30%</span><strong>${num(m1)}</strong></div>
                  <div><span class="muted-2">ثانية 40%</span><strong>${num(m2)}</strong></div>
                  <div><span class="muted-2">أخيرة 30%</span><strong>${num(m3)}</strong></div>
                </div>
                <div class="xs muted-2" style="margin-top:8px">
                  عمولة إمكان (10%): ${sdgText(comm)} · صافي المصمم: ${sdgText(pkg.price - comm)}
                </div>
              </div>

              <a class="btn btn-gold btn-block" href="#/forms/order?service=${esc(s.id)}&pkg=${activeIdx}">
                اطلب هذه الباقة (تجهيز مسودة)
              </a>
              <p class="xs muted-2" style="text-align:center;margin-top:10px">
                الدفع يدوي بوساطة بشرية بعد الاتفاق المكتوب — لا خصم تلقائي.
              </p>
            </aside>
          </div>
        </div>
      </section>
    `;
  }

  /* =====================================================================
     الصفحة 4: دليل المصممين
     ===================================================================== */
  function creatorsPage(q) {
    const query = q.get("q") || "";
    const cat = q.get("cat") || "";
    const city = q.get("city") || "";
    const kind = q.get("kind") || "";

    const all = visibleCreators();
    const cities = [...new Set(all.map(c => c.city).concat(D.cities))];

    const list = all.filter(c => {
      if (cat && c.specialty !== cat) return false;
      if (city && c.city !== city) return false;
      if (kind && c.origin !== kind) return false;
      if (query) {
        const hay = norm([c.name, c.title, c.bio, c.city, catName(c.specialty), ...(c.skills || [])].join(" "));
        if (!hay.includes(norm(query))) return false;
      }
      return true;
    }).sort((a, b) => {
      const rank = o => o === "real" ? 0 : o === "local" ? 1 : 2;
      return rank(a.origin) - rank(b.origin);
    });

    const hasFilters = Boolean(query || cat || city || kind);

    return `
      <section class="page-head">
        <div class="wrap">
          <div class="crumbs"><a href="#/">الرئيسية</a> <span>/</span> <span>دليل المصممين</span></div>
          <div class="page-head-row">
            <div>
              <h1>دليل المصممين السودانيين</h1>
              <p class="section-sub">ملفات حقيقية فقط. لا توجد تقييمات أو أعداد طلبات مخترعة.</p>
            </div>
            <a class="btn btn-gold" href="#/forms/join-designer">انضم كمصمم (مسودة ملف)</a>
          </div>
        </div>
      </section>

      <section class="section" style="padding-top:26px">
        <div class="wrap">
          <form id="creators-filter-form" class="filter-panel" role="search">
            <div class="filter-grid" style="grid-template-columns:repeat(auto-fit,minmax(175px,1fr))">
              <div class="field">
                <label for="cf-q">ابحث باسم أو مهارة</label>
                <input id="cf-q" name="q" type="search" value="${esc(query)}" placeholder="خط عربي، Figma، شعار...">
              </div>
              <div class="field">
                <label for="cf-cat">التخصص</label>
                <select id="cf-cat" name="cat">
                  <option value="">كل المجالات</option>
                  ${D.categories.map(c => `<option value="${esc(c.id)}" ${cat === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label for="cf-city">المدينة</label>
                <select id="cf-city" name="city">
                  <option value="">كل المدن</option>
                  ${cities.map(ci => `<option value="${esc(ci)}" ${city === ci ? "selected" : ""}>${esc(ci)}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label for="cf-kind">نوع الملف</label>
                <select id="cf-kind" name="kind">
                  <option value="">الكل</option>
                  <option value="real" ${kind === "real" ? "selected" : ""}>ملفات حقيقية فقط</option>
                  <option value="local" ${kind === "local" ? "selected" : ""}>مسودات محلية فقط</option>
                </select>
              </div>
            </div>
            <div class="row-between" style="margin-top:12px">
              <span class="small muted">المعروضون: <strong class="gold-text">${list.length}</strong> مصمم</span>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                ${hasFilters ? `<a class="btn btn-sm btn-ghost" href="#/creators">إعادة ضبط</a>` : ""}
                <button type="submit" class="btn btn-sm btn-purple">تطبيق</button>
              </div>
            </div>
          </form>

          ${list.length ? `<div class="cards-grid-2">${list.map(creatorCard).join("")}</div>` : `
            <div class="empty-state">
              <div class="empty-icon">${icon("search", "ic-lg")}</div>
              <h3>لا يوجد مصممون مطابقون</h3>
              <p>جرّب تعديل الفلاتر أو أظهر بيانات المثال إذا كانت مخفية، أو أنشئ مسودة ملف مصمم جديدة لتجربة الرحلة.</p>
              <div class="empty-actions">
                <a class="btn btn-gold" href="#/creators">مسح الفلاتر</a>
                ${!state.showDemo ? `` : ""}
                <a class="btn btn-ghost" href="#/forms/join-designer">انضم كمصمم</a>
              </div>
            </div>
          `}
        </div>
      </section>
    `;
  }

  /* =====================================================================
     صفحة بروفايل المصمم ومعرض الأعمال
     ===================================================================== */
  function creatorDetailPage(id) {
    const c = findCreator(id);
    if (!c) {
      return notFoundPage("الملف غير موجود", "لم نعثر على بروفايل هذا المصمم.", "#/creators", "العودة لدليل المصممين");
    }
    const creatorServices = visibleServices().filter(s => s.creatorId === c.id);
    const portfolio = c.portfolio || [];

    return `
      <section class="page-head">
        <div class="wrap">
          <div class="crumbs">
            <a href="#/">الرئيسية</a> <span>/</span>
            <a href="#/creators">المصممون</a> <span>/</span>
            <span>${esc(c.name)}</span>
          </div>
          <div class="page-head-row" style="margin-top:12px">
            <div class="creator-row" style="gap:16px">
              <div class="avatar avatar-lg">${esc(initials(c.name))}</div>
              <div>
                <div class="tags-row" style="margin-bottom:6px">
                  ${originBadge(c)}
                  <span class="badge badge-cat">${esc(catName(c.specialty))}</span>
                </div>
                <h1>${esc(c.name)}</h1>
                <p class="muted">${esc(c.title)} · ${esc(c.city)}</p>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <a class="btn btn-gold" href="#/forms/order?creator=${esc(c.id)}">اطلب عملاً (مسودة طلب)</a>
              ${c.origin === "local" ? `<button type="button" class="btn btn-danger btn-sm" data-delete-local-creator="${esc(c.id)}">${icon("trash", "ic-sm")} حذف المسودة المحلية</button>` : ""}
            </div>
          </div>
        </div>
      </section>

      <section class="section" style="padding-top:26px">
        <div class="wrap stack-lg">
          <div class="detail-layout">
            <div class="stack">
              <div class="panel">
                <h2>نبذة عن المصمم</h2>
                <p class="muted" style="margin-top:10px;line-height:1.8">${esc(c.bio)}</p>
                <div class="tags-row" style="margin-top:14px">
                  ${(c.skills || []).map(sk => `<span class="tag">${esc(sk)}</span>`).join("")}
                </div>
              </div>

              <div class="panel">
                <div class="row-between" style="margin-bottom:14px">
                  <h2>معرض الأعمال</h2>
                  ${c.origin === "demo" ? `<span class="badge badge-demo">أعمال مثال توضيحية</span>` : ""}
                </div>
                ${portfolio.length ? `
                  <div class="portfolio-grid">
                    ${portfolio.map((item, idx) => `
                      <button type="button" class="portfolio-item" data-open-work="${esc(c.id)}:${idx}">
                        <div style="aspect-ratio:16/10">${artSvg(item.kind || "pattern", c.palette, (c.seed || 1) + idx * 7)}</div>
                        <div class="portfolio-caption">
                          <strong style="color:#fff;font-size:0.94rem">${esc(item.title)}</strong>
                          <span class="xs muted">${esc(item.desc || "اضغط للمعاينة")}</span>
                        </div>
                      </button>
                    `).join("")}
                  </div>
                ` : `
                  <div class="callout">
                    ${icon("image")}
                    <div>لم يضف هذا المصمم أعمالاً إلى المعرض بعد. لا نعرض صوراً أو أعمالاً غير تابعة لصاحب الملف.</div>
                  </div>
                `}
              </div>

              ${creatorServices.length ? `
                <div>
                  <h2 style="margin-bottom:14px">الخدمات المعروضة</h2>
                  <div class="cards-grid-2">${creatorServices.map(serviceCard).join("")}</div>
                </div>
              ` : ""}
            </div>

            <aside class="stack">
              <div class="panel panel-gold">
                <span class="xs muted">الأسعار تبدأ من</span>
                <div class="pkg-price" style="margin-block:4px 12px">${sdg(c.startingPrice || 0)}</div>
                <div class="callout" style="margin-bottom:14px">
                  ${icon("shield")}
                  <div class="small">
                    <strong>سجل الثقة والطلبات:</strong><br>
                    لا توجد تقييمات أو طلبات مكتملة مسجّلة على المنصة بعد — نعرض التقييمات الحقيقية فقط بعد إغلاق مشاريع فعلية.
                  </div>
                </div>
                <a class="btn btn-gold btn-block" href="#/forms/order?creator=${esc(c.id)}">جهّز مسودة طلب لهذا المصمم</a>
              </div>
            </aside>
          </div>
        </div>
      </section>
    `;
  }

  /* =====================================================================
     الصفحة 5: المشاريع المفتوحة
     ===================================================================== */
  function projectsPage(q) {
    const query = q.get("q") || "";
    const cat = q.get("cat") || "";
    const budget = q.get("budget") || "";

    const all = visibleProjects();
    const list = all.filter(p => {
      if (cat && p.category !== cat) return false;
      if (budget === "lt150" && p.budgetMax >= 150000) return false;
      if (budget === "150-400" && (p.budgetMax < 150000 || p.budgetMin > 400000)) return false;
      if (budget === "gt400" && p.budgetMax <= 400000) return false;
      if (query) {
        const hay = norm([p.title, p.description, p.city, p.clientName, catName(p.category), ...(p.skills || [])].join(" "));
        if (!hay.includes(norm(query))) return false;
      }
      return true;
    }).sort((a, b) => {
      const rank = o => o === "local" ? 0 : o === "real" ? 1 : 2;
      return rank(a.origin) - rank(b.origin);
    });

    const hasFilters = Boolean(query || cat || budget);

    return `
      <section class="page-head">
        <div class="wrap">
          <div class="crumbs"><a href="#/">الرئيسية</a> <span>/</span> <span>المشاريع المفتوحة</span></div>
          <div class="page-head-row">
            <div>
              <h1>المشاريع المفتوحة</h1>
              <p class="section-sub">العملاء ينشرون المشروع، والمصممون يقدمون عروضهم <strong>مجاناً</strong> بدون أي نقاط أو رسوم تقديم.</p>
            </div>
            <a class="btn btn-gold" href="#/forms/post-project">انشر مشروعاً مجاناً</a>
          </div>
        </div>
      </section>

      <section class="section" style="padding-top:26px">
        <div class="wrap">
          <div class="callout callout-gold" style="margin-bottom:18px">
            ${icon("spark")}
            <div>التقديم على المشاريع <strong>مجاني دائماً</strong> في إمكان. عند نشر مشروع من النموذج أدناه يمكنك حفظه كـ <strong>«مسودة محلية»</strong> ليظهر فوراً هنا في متصفحك فقط، دون ادعاء إرسال لخادم خارجي.</div>
          </div>

          <form id="projects-filter-form" class="filter-panel" role="search">
            <div class="filter-grid" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr))">
              <div class="field">
                <label for="pf-q">بحث في المشاريع</label>
                <input id="pf-q" name="q" type="search" value="${esc(query)}" placeholder="مقهى، تغليف، عرض تقديمي...">
              </div>
              <div class="field">
                <label for="pf-cat">المجال</label>
                <select id="pf-cat" name="cat">
                  <option value="">كل المجالات</option>
                  ${D.categories.map(c => `<option value="${esc(c.id)}" ${cat === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label for="pf-budget">الميزانية</label>
                <select id="pf-budget" name="budget">
                  <option value="">كل الميزانيات</option>
                  <option value="lt150" ${budget === "lt150" ? "selected" : ""}>أقل من 150,000 ج.س.</option>
                  <option value="150-400" ${budget === "150-400" ? "selected" : ""}>150,000 – 400,000 ج.س.</option>
                  <option value="gt400" ${budget === "gt400" ? "selected" : ""}>أكثر من 400,000 ج.س.</option>
                </select>
              </div>
            </div>
            <div class="row-between" style="margin-top:12px">
              <span class="small muted">المشاريع المعروضة: <strong class="gold-text">${list.length}</strong></span>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                ${hasFilters ? `<a class="btn btn-sm btn-ghost" href="#/projects">إعادة ضبط</a>` : ""}
                <button type="submit" class="btn btn-sm btn-purple">تطبيق</button>
              </div>
            </div>
          </form>

          ${list.length ? `<div class="cards-grid-2">${list.map(projectCard).join("")}</div>` : `
            <div class="empty-state">
              <div class="empty-icon">${icon("fileText", "ic-lg")}</div>
              <h3>لا توجد مشاريع مطابقة حالياً</h3>
              <p>${!state.showDemo ? "لا توجد مشاريع مفتوحة مطابقة حالياً. يمكنك نشر مشروع جديد الآن مجاناً." : "جرّب كلمات بحث أخرى أو أعد ضبط الفلاتر."}</p>
              <div class="empty-actions">
                <a class="btn btn-gold" href="#/forms/post-project">انشر مشروعاً الآن</a>
                ${hasFilters ? `<a class="btn btn-ghost" href="#/projects">إعادة ضبط</a>` : ""}
                ${!state.showDemo ? `` : ""}
              </div>
            </div>
          `}
        </div>
      </section>
    `;
  }

  function projectDetailPage(id) {
    const p = findProject(id);
    if (!p) {
      return notFoundPage("المشروع غير موجود", "لم نجد هذا المشروع.", "#/projects", "العودة للمشاريع");
    }
    const mid = Math.round((Number(p.budgetMin) + Number(p.budgetMax)) / 2);
    const [m1, m2, m3] = split304030(mid);

    return `
      <section class="page-head">
        <div class="wrap">
          <div class="crumbs">
            <a href="#/">الرئيسية</a> <span>/</span>
            <a href="#/projects">المشاريع</a> <span>/</span>
            <span>${esc(p.title)}</span>
          </div>
          <div class="page-head-row" style="margin-top:10px">
            <div>
              <div class="tags-row" style="margin-bottom:8px">
                ${originBadge(p)}
                <span class="badge badge-cat">${esc(catName(p.category))}</span>
              </div>
              <h1>${esc(p.title)}</h1>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <a class="btn btn-gold" href="#/forms/proposal?project=${esc(p.id)}">قدّم عرضك مجاناً</a>
              ${p.origin === "local" ? `<button type="button" class="btn btn-danger btn-sm" data-delete-local-project="${esc(p.id)}">${icon("trash", "ic-sm")} حذف المسودة</button>` : ""}
            </div>
          </div>
        </div>
      </section>

      <section class="section" style="padding-top:26px">
        <div class="wrap detail-layout">
          <div class="stack">
            <div class="panel">
              <h2>تفاصيل المشروع المطلوبة</h2>
              <p class="muted" style="margin-top:10px;line-height:1.85">${esc(p.description)}</p>
              <div class="tags-row" style="margin-top:16px">
                ${(p.skills || []).map(sk => `<span class="tag">${esc(sk)}</span>`).join("")}
              </div>
            </div>
            <div class="panel">
              <h2 style="margin-bottom:10px">تقدير الدفعات (بناءً على متوسط الميزانية)</h2>
              <p class="small muted">متوسط الميزانية التقديري: <strong>${sdg(mid)}</strong> — عمولة إمكان 10%: ${sdg(commOf(mid, 0.10))}</p>
              <div class="milestones-grid">
                <div class="milestone-card"><div class="milestone-pct">دفعة أولى 30%</div><div class="milestone-amt">${sdg(m1)}</div><div class="xs muted">قبل بدء التنفيذ</div></div>
                <div class="milestone-card"><div class="milestone-pct">دفعة ثانية 40%</div><div class="milestone-amt">${sdg(m2)}</div><div class="xs muted">عند المراجعة واعتماد الاتجاه</div></div>
                <div class="milestone-card"><div class="milestone-pct">دفعة أخيرة 30%</div><div class="milestone-amt">${sdg(m3)}</div><div class="xs muted">بعد التسليم النهائي</div></div>
              </div>
            </div>
          </div>
          <aside class="panel panel-gold stack">
            <div>
              <span class="xs muted">نطاق الميزانية</span>
              <div class="pkg-price" style="font-size:1.35rem;margin-top:4px">${sdg(p.budgetMin)} – ${sdg(p.budgetMax)}</div>
            </div>
            <div class="pkg-meta-row">
              <div class="mini-stat"><span>المدة المقترحة</span><strong>${esc(daysAr(p.deadlineDays))}</strong></div>
              <div class="mini-stat"><span>المدينة</span><strong>${esc(p.city)}</strong></div>
            </div>
            <div class="mini-stat"><span>صاحب المشروع</span><strong>${esc(p.clientName)}</strong></div>
            <a class="btn btn-gold btn-block" href="#/forms/proposal?project=${esc(p.id)}">تقديم عرض مجاني (تجهيز مسودة)</a>
            <p class="xs muted-2" style="text-align:center">لا توجد عروض مخترعة أو عدادات وهمية لهذا المشروع.</p>
          </aside>
        </div>
      </section>
    `;
  }

  /* =====================================================================
     الصفحة 6: رحلة المشروع في 8 مراحل
     ===================================================================== */
  function journeyPage(q) {
    const param = Number(q.get("stage"));
    if (param >= 1 && param <= 8) currentStageIdx = param - 1;
    const st = D.journeyStages[currentStageIdx] || D.journeyStages[0];

    return `
      <section class="page-head">
        <div class="wrap">
          <div class="crumbs"><a href="#/">الرئيسية</a> <span>/</span> <span>رحلة المشروع</span></div>
          <h1>رحلة المشروع في 8 مراحل واضحة</h1>
          <p class="section-sub">طلب ← اتفاق ← دفعة أولى ← تنفيذ ← مراجعة ← تسليم ← دفعة أخيرة ← تقييم. اضغط على أي مرحلة لعرض دور كل طرف.</p>
        </div>
      </section>

      <section class="section" style="padding-top:26px">
        <div class="wrap stack-lg">
          <div class="journey-rail" role="tablist" aria-label="مراحل المشروع الثمانية">
            ${D.journeyStages.map((s, idx) => `
              <button type="button" role="tab" class="stage-btn ${idx === currentStageIdx ? "active" : ""}"
                aria-selected="${idx === currentStageIdx}" data-stage-idx="${idx}">
                <span class="stage-num">${s.num}</span>
                <span class="stage-label">${esc(s.title)}</span>
              </button>
            `).join("")}
          </div>

          <div class="panel panel-gold">
            <div class="row-between">
              <div>
                <span class="badge badge-gold">المرحلة ${st.num} من 8</span>
                <h2 style="margin-top:8px;font-size:1.7rem">${esc(st.title)}</h2>
              </div>
              <span class="badge badge-cat">المخرج: ${esc(st.output)}</span>
            </div>
            <p class="muted" style="margin-top:12px;font-size:1.04rem;line-height:1.8">${esc(st.summary)}</p>

            <div class="stage-roles">
              <div class="role-box"><h4>دور العميل</h4><p class="small muted">${esc(st.client)}</p></div>
              <div class="role-box"><h4>دور المصمم</h4><p class="small muted">${esc(st.designer)}</p></div>
              <div class="role-box"><h4>دور وساطة إمكان (البشرية)</h4><p class="small muted">${esc(st.mediator)}</p></div>
            </div>

            <div class="row-between" style="margin-top:18px">
              <button type="button" class="btn btn-sm btn-ghost" data-stage-idx="${Math.max(0, currentStageIdx - 1)}" ${currentStageIdx === 0 ? "disabled" : ""}>المرحلة السابقة</button>
              <button type="button" class="btn btn-sm btn-gold" data-stage-idx="${Math.min(7, currentStageIdx + 1)}" ${currentStageIdx === 7 ? "disabled" : ""}>المرحلة التالية</button>
            </div>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>#</th><th>المرحلة</th><th>الملخص</th><th>المخرج الموثق</th></tr>
              </thead>
              <tbody>
                ${D.journeyStages.map((s, idx) => `
                  <tr class="${idx === currentStageIdx ? "highlight-row" : ""}">
                    <td><strong>${s.num}</strong></td>
                    <td><strong>${esc(s.title)}</strong></td>
                    <td class="muted">${esc(s.summary)}</td>
                    <td>${esc(s.output)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    `;
  }

  /* =====================================================================
     الصفحة 7: الدفع 30/40/30 ومقارنة العمولات
     ===================================================================== */
  function paymentsPage() {
    return `
      <section class="page-head">
        <div class="wrap">
          <div class="crumbs"><a href="#/">الرئيسية</a> <span>/</span> <span>الدفع والعمولة</span></div>
          <h1>الدفع 30/40/30 ومقارنة العمولات</h1>
          <p class="section-sub">شفافية كاملة: الدفع في المرحلة الأولى يتم يدوياً بتحويل محلي بوساطة بشرية، وعمولة المنصة 10% فقط.</p>
        </div>
      </section>

      <section class="section" style="padding-top:26px">
        <div class="wrap stack-lg">
          <div class="callout callout-gold">
            ${icon("alert")}
            <div>
              <strong>تنبيه صريح عن آلية الدفع في المرحلة الأولى:</strong>
              الدفع حالياً <strong>يدوي بوساطة بشرية كاملة</strong> عبر تحويل محلي (مثل بنكك أو تحويل بنكي سوداني) إلى حساب الوساطة الذي يؤكده فريق إمكان عند الاتفاق. لا توجد بوابة دفع إلكتروني أو خصم تلقائي في هذه المرحلة.
            </div>
          </div>

          <div class="calc-grid">
            <div class="panel panel-gold">
              <h2>حاسبة الدفعات والعمولة</h2>
              <p class="small muted" style="margin-top:6px">أدخل قيمة المشروع المتفق عليها بالجنيه السوداني لمعرفة توزيع الدفعات ومقارنة صافي المصمم فوراً.</p>
              <div class="field" style="margin-top:16px">
                <label for="calc-amount">قيمة المشروع (جنيه سوداني ج.س.)</label>
                <input id="calc-amount" type="number" min="1000" step="5000" value="${currentCalcAmount}" inputmode="numeric">
              </div>
              <div class="presets-row">
                ${[100000, 250000, 500000, 1000000].map(v => `
                  <button type="button" class="preset-btn" data-calc-preset="${v}">${num(v)} ج.س.</button>
                `).join("")}
              </div>
              <div id="calc-milestones" class="milestones-grid"></div>
              <div id="calc-summary" class="callout callout-ok" style="margin-top:14px"></div>
            </div>

            <div class="panel">
              <h2>مقارنة صافي ما يستلمه المصمم</h2>
              <p class="small muted" style="margin-top:6px">لنفس قيمة المشروع التي أدخلتها، هذه المقارنة التقريبية بعد خصم عمولة المنصة فقط (قبل أي رسوم تحويل دولية إضافية لدى المنصات الأخرى):</p>
              <div id="calc-bars" class="bar-compare"></div>
            </div>
          </div>

          <div>
            <h2 style="margin-bottom:14px">مقارنة صريحة: إمكان مقابل مستقل وخمسات وفايفر</h2>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>المنصة</th>
                    <th>عمولة المنصة</th>
                    <th>رسوم على العميل</th>
                    <th>التقديم والعروض</th>
                    <th>طريقة السحب</th>
                    <th>الوصول من السودان</th>
                  </tr>
                </thead>
                <tbody>
                  ${D.commissions.map(cm => `
                    <tr class="${cm.highlight ? "highlight-row" : ""}">
                      <td><strong>${esc(cm.name)}</strong></td>
                      <td><strong>${esc(cm.rateLabel)}</strong></td>
                      <td>${esc(cm.buyerFee)}</td>
                      <td>${esc(cm.applyFee)}</td>
                      <td>${esc(cm.payout)}</td>
                      <td>${esc(cm.sudanAccess)}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function updateCalculatorUI() {
    const input = document.getElementById("calc-amount");
    if (!input) return;
    const raw = Number(input.value);
    const val = Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
    currentCalcAmount = val;
    const [m1, m2, m3] = split304030(val);
    const emkanComm = commOf(val, 0.10);
    const emkanNet = val - emkanComm;

    const ms = document.getElementById("calc-milestones");
    if (ms) {
      ms.innerHTML = `
        <div class="milestone-card"><div class="milestone-pct">دفعة أولى · 30%</div><div class="milestone-amt">${sdg(m1)}</div><div class="xs muted">قبل بدء التنفيذ</div></div>
        <div class="milestone-card"><div class="milestone-pct">دفعة ثانية · 40%</div><div class="milestone-amt">${sdg(m2)}</div><div class="xs muted">بعد اعتماد الاتجاه</div></div>
        <div class="milestone-card"><div class="milestone-pct">دفعة أخيرة · 30%</div><div class="milestone-amt">${sdg(m3)}</div><div class="xs muted">بعد التسليم النهائي</div></div>
      `;
    }
    const sum = document.getElementById("calc-summary");
    if (sum) {
      sum.innerHTML = `${icon("wallet")}
        <div>
          <strong>عمولة إمكان (10%): ${sdg(emkanComm)}</strong><br>
          صافي ما يستلمه المصمم بعد التسليم: <strong>${sdg(emkanNet)}</strong> (90% من قيمة الاتفاق).
        </div>`;
    }
    const bars = document.getElementById("calc-bars");
    if (bars) {
      bars.innerHTML = D.commissions.map(cm => {
        const comm = commOf(val, cm.rate);
        const net = val - comm;
        const pct = val > 0 ? Math.round((net / val) * 100) : 0;
        const diff = emkanNet - net;
        return `<div>
          <div class="bar-row-head">
            <span><strong>${esc(cm.name)}</strong> (${esc(cm.rateLabel)})</span>
            <span class="gold-text">صافي: ${sdg(net)} ${diff > 0 ? `<span class="xs muted">(أقل بـ ${num(diff)} ج.س.)</span>` : ""}</span>
          </div>
          <div class="bar-track"><div class="bar-fill ${cm.highlight ? "emkan" : ""}" style="width:${pct}%"></div></div>
        </div>`;
      }).join("");
    }
  }

  /* =====================================================================
     الصفحة 8: النماذج الحقيقية وتجهيز المسودات (بدون إرسال وهمي!)
     ===================================================================== */
  function formsPage(type, q) {
    const validTypes = ["order", "post-project", "proposal", "join-designer"];
    const active = validTypes.includes(type) ? type : "post-project";
    const service = q.get("service") ? findService(q.get("service")) : null;
    const pkgIdx = Number(q.get("pkg") || 0);
    const selectedPkg = service && service.packages[pkgIdx] ? service.packages[pkgIdx] : (service ? service.packages[0] : null);
    const creator = q.get("creator") ? findCreator(q.get("creator")) : (service ? findCreator(service.creatorId) : null);
    const project = q.get("project") ? findProject(q.get("project")) : null;

    const tabs = [
      ["order", "طلب خدمة"],
      ["post-project", "نشر مشروع"],
      ["proposal", "تقديم عرض مجاني"],
      ["join-designer", "انضم كمصمم"]
    ];

    let fieldsHtml = "";
    if (active === "order") {
      fieldsHtml = `
        <div class="field">
          <label for="f-name">اسمك الكامل *</label>
          <input id="f-name" name="name" type="text" placeholder="مثال: أحمد علي">
        </div>
        <div class="field">
          <label for="f-contact">رقم واتساب / هاتف أو بريد إلكتروني *</label>
          <input id="f-contact" name="contact" type="text" dir="ltr" style="text-align:right" placeholder="+2499... أو name@example.com">
        </div>
        <div class="field">
          <label for="f-city">مدينتك *</label>
          <select id="f-city" name="city">
            <option value="">اختر المدينة</option>
            ${D.cities.map(ci => `<option value="${esc(ci)}">${esc(ci)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="f-cat">المجال التصميمي *</label>
          <select id="f-cat" name="cat">
            <option value="">اختر المجال</option>
            ${D.categories.map(c => `<option value="${esc(c.id)}" ${service?.category === c.id || creator?.specialty === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
          </select>
        </div>
        <div class="field col-span-2">
          <label for="f-target">الخدمة أو المصمم المستهدف</label>
          <input id="f-target" name="target" type="text" value="${esc(service ? `${service.title} — باقة ${selectedPkg.name} (${sdgText(selectedPkg.price)})` : creator ? `${creator.name} (${creator.city})` : "")}" placeholder="اكتب اسم الخدمة أو اتركه عاماً لتقترح عليك إمكان مصمماً">
        </div>
        <div class="field">
          <label for="f-budget">الميزانية المتوقعة (ج.س.) *</label>
          <input id="f-budget" name="budget" type="number" min="5000" step="1000" value="${selectedPkg ? selectedPkg.price : ""}" placeholder="مثال: 180000">
        </div>
        <div class="field">
          <label for="f-days">المدة المطلوبة بالأيام *</label>
          <input id="f-days" name="days" type="number" min="1" max="120" value="${selectedPkg ? selectedPkg.days : 7}">
        </div>
        <div class="field col-span-2">
          <label for="f-details">تفاصيل الطلب والمخرجات المطلوبة *</label>
          <textarea id="f-details" name="details" placeholder="اشرح فكرتك، الجمهور المستهدف، المقاسات أو الصيغ المطلوبة، وأي مراجع أو نصوص جاهزة..."></textarea>
        </div>
      `;
    } else if (active === "post-project") {
      fieldsHtml = `
        <div class="field col-span-2">
          <label for="f-title">عنوان المشروع *</label>
          <input id="f-title" name="title" type="text" placeholder="مثال: تصميم هوية بصرية لمتجر عسل سوداني">
        </div>
        <div class="field">
          <label for="f-client">اسم العميل أو الجهة *</label>
          <input id="f-client" name="client" type="text" placeholder="مثال: شركة النيل للأغذية">
        </div>
        <div class="field">
          <label for="f-contact">وسيلة التواصل (هاتف أو بريد) *</label>
          <input id="f-contact" name="contact" type="text" dir="ltr" style="text-align:right" placeholder="+2499... أو name@example.com">
        </div>
        <div class="field">
          <label for="f-cat">المجال (10 مجالات فقط) *</label>
          <select id="f-cat" name="cat">
            <option value="">اختر المجال</option>
            ${D.categories.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="f-city">المدينة *</label>
          <select id="f-city" name="city">
            <option value="">اختر المدينة</option>
            ${D.cities.map(ci => `<option value="${esc(ci)}">${esc(ci)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="f-bmin">أقل ميزانية (ج.س.) *</label>
          <input id="f-bmin" name="bmin" type="number" min="5000" step="1000" placeholder="مثال: 120000">
        </div>
        <div class="field">
          <label for="f-bmax">أعلى ميزانية (ج.س.) *</label>
          <input id="f-bmax" name="bmax" type="number" min="5000" step="1000" placeholder="مثال: 250000">
        </div>
        <div class="field">
          <label for="f-days">المدة المطلوبة بالأيام *</label>
          <input id="f-days" name="days" type="number" min="1" max="180" value="14">
        </div>
        <div class="field">
          <label for="f-skills">مهارات مطلوبة (مفصولة بفاصلة)</label>
          <input id="f-skills" name="skills" type="text" placeholder="شعارات، تغليف، طباعة">
        </div>
        <div class="field col-span-2">
          <label for="f-details">وصف المشروع والمخرجات المطلوبة *</label>
          <textarea id="f-details" name="details" placeholder="وضح تفاصيل المشروع بدقة، عدد التصاميم، وهل الملفات للطباعة أم للنشر الرقمي..."></textarea>
        </div>
        <div class="col-span-2">
          <label class="checkbox-line">
            <input type="checkbox" name="saveLocal" checked>
            <span>احفظ نسخة معاينة محلية في قائمة «المشاريع المفتوحة» داخل متصفحي فقط (تُعلّم بـ «مسودة محلية») لتجربة الرحلة.</span>
          </label>
        </div>
      `;
    } else if (active === "proposal") {
      fieldsHtml = `
        <div class="field col-span-2">
          <label for="f-project">المشروع المستهدف *</label>
          <select id="f-project" name="project">
            <option value="">اختر المشروع</option>
            ${visibleProjects().map(p => `<option value="${esc(p.id)}" ${project?.id === p.id ? "selected" : ""}>${esc(p.title)} (${sdgText(p.budgetMin)} – ${sdgText(p.budgetMax)})</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="f-name">اسمك كمصمم *</label>
          <input id="f-name" name="name" type="text" placeholder="مثال: سارة محمد">
        </div>
        <div class="field">
          <label for="f-contact">وسيلة التواصل (هاتف أو بريد) *</label>
          <input id="f-contact" name="contact" type="text" dir="ltr" style="text-align:right" placeholder="+2499... أو designer@example.com">
        </div>
        <div class="field">
          <label for="f-price">السعر المقترح (ج.س.) *</label>
          <input id="f-price" name="price" type="number" min="5000" step="1000" value="${project ? Math.round((project.budgetMin + project.budgetMax) / 2) : ""}" placeholder="مثال: 200000">
        </div>
        <div class="field">
          <label for="f-days">مدة التنفيذ بالأيام *</label>
          <input id="f-days" name="days" type="number" min="1" max="120" value="${project ? project.deadlineDays : 10}">
        </div>
        <div class="field">
          <label for="f-revs">عدد جولات التعديل المشمولة *</label>
          <input id="f-revs" name="revs" type="number" min="1" max="15" value="3">
        </div>
        <div class="field">
          <label for="f-portfolio">رابط أعمال سابقة (اختياري)</label>
          <input id="f-portfolio" name="portfolio" type="url" placeholder="https://...">
        </div>
        <div class="field col-span-2">
          <label for="f-details">تفاصيل العرض وخطة التنفيذ *</label>
          <textarea id="f-details" name="details" placeholder="اشرح للعميل كيف ستنفذ المشروع، وما المخرجات والصيغ التي سيتسلمها..."></textarea>
        </div>
      `;
    } else {
      fieldsHtml = `
        <div class="field">
          <label for="f-name">اسمك الكامل *</label>
          <input id="f-name" name="name" type="text" placeholder="الاسم كما تريد ظهوره">
        </div>
        <div class="field">
          <label for="f-contact">وسيلة التواصل (هاتف أو بريد) *</label>
          <input id="f-contact" name="contact" type="text" dir="ltr" style="text-align:right" placeholder="+2499... أو name@example.com">
        </div>
        <div class="field">
          <label for="f-city">المدينة *</label>
          <select id="f-city" name="city">
            <option value="">اختر المدينة</option>
            ${D.cities.map(ci => `<option value="${esc(ci)}">${esc(ci)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="f-cat">التخصص الرئيسي (من الـ 10 فقط) *</label>
          <select id="f-cat" name="cat">
            <option value="">اختر التخصص</option>
            ${D.categories.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="f-title">المسمى التعريفي المختصر *</label>
          <input id="f-title" name="title" type="text" placeholder="مثال: مصمم شعارات وهوية بصرية">
        </div>
        <div class="field">
          <label for="f-price">تبدأ خدماتك من (ج.س.) *</label>
          <input id="f-price" name="price" type="number" min="5000" step="1000" placeholder="مثال: 60000">
        </div>
        <div class="field col-span-2">
          <label for="f-skills">أهم المهارات والبرامج (مفصولة بفاصلة) *</label>
          <input id="f-skills" name="skills" type="text" placeholder="مثال: Illustrator, Photoshop, شعارات, طباعة">
        </div>
        <div class="field col-span-2">
          <label for="f-details">نبذة صادقة عن خبرتك وأسلوب عملك *</label>
          <textarea id="f-details" name="details" placeholder="اكتب بإيجاز ما تقدمه فعلياً وما يميز عملك..."></textarea>
        </div>
        <div class="col-span-2">
          <label class="checkbox-line">
            <input type="checkbox" name="saveLocal" checked>
            <span>احفظ نسخة معاينة محلية في «دليل المصممين» داخل متصفحي فقط (تُعلّم بـ «مسودة محلية»).</span>
          </label>
        </div>
      `;
    }

    return `
      <section class="page-head">
        <div class="wrap">
          <div class="crumbs"><a href="#/">الرئيسية</a> <span>/</span> <span>النماذج والمسودات</span></div>
          <h1>نماذج حقيقية بتجهيز مسودة قابلة للنسخ والتنزيل</h1>
          <p class="section-sub">بدون أي ادعاء إرسال وهمي: نتحقق من كل حقل برسائل عربية واضحة ونجهز لك مسودة منظمة ready-to-send.</p>
        </div>
      </section>

      <section class="section" style="padding-top:26px">
        <div class="wrap">
          <div class="form-tabs" role="tablist" aria-label="أنواع النماذج">
            ${tabs.map(([k, label]) => `
              <a class="form-tab ${active === k ? "active" : ""}" href="#/forms/${k}">${label}</a>
            `).join("")}
          </div>

          <div class="callout callout-gold" style="margin-bottom:20px">
            ${icon("info")}
            <div>
              <strong>كيف يعمل هذا النموذج بصراحة؟</strong>
              هذا النموذج <strong>لا يرسل بياناتك إلى خادم خارجي</strong> لأن المنصة حالياً بدون خادم خلفي. عند الضغط على «تجهيز المسودة» سيتم التحقق من صحة المدخلات وإنشاء نص منظم يمكنك <strong>نسخه أو تنزيله كملف نصي (.txt)</strong> وإرساله يدوياً لفريق إمكان.
            </div>
          </div>

          <div class="panel">
            <form id="emkan-draft-form" data-form-type="${esc(active)}" novalidate>
              <div id="form-error-summary" role="alert" style="margin-bottom:16px"></div>
              <div class="form-grid">
                ${fieldsHtml}
                <div class="col-span-2">
                  <label class="checkbox-line">
                    <input type="checkbox" name="ack" id="f-ack">
                    <span>أفهم أن الدفع في المرحلة الأولى يدوي بتحويل محلي 30/40/30 بوساطة بشرية وعمولة 10%، وأن هذا النموذج يجهز مسودة فقط دون إرسال تلقائي. *</span>
                  </label>
                </div>
                <div class="col-span-2" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">
                  <button type="submit" class="btn btn-gold">${icon("fileText", "ic-sm")} تجهيز المسودة للنسخ والتنزيل</button>
                  <button type="reset" class="btn btn-ghost">مسح الحقول</button>
                </div>
              </div>
            </form>

            <div id="draft-output-container"></div>
          </div>
        </div>
      </section>
    `;
  }

  /* التحقق العربي وتجهيز المسودة */
  function validateContact(val) {
    const v = String(val || "").trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    const digits = v.replace(/\D/g, "");
    const isPhone = digits.length >= 9 && digits.length <= 15;
    return isEmail || isPhone;
  }

  function handleDraftSubmit(form) {
    const type = form.dataset.formType;
    const fd = new FormData(form);
    const get = k => String(fd.get(k) || "").trim();
    const errors = [];

    // إزالة أخطاء سابقة
    form.querySelectorAll(".field-error").forEach(el => el.remove());
    form.querySelectorAll(".has-error").forEach(el => el.classList.remove("has-error"));
    form.querySelectorAll("[aria-invalid]").forEach(el => el.removeAttribute("aria-invalid"));

    const addErr = (name, msg) => {
      errors.push({ name, msg });
      const el = form.elements[name];
      if (el && el.closest(".field")) {
        el.closest(".field").classList.add("has-error");
        el.setAttribute("aria-invalid", "true");
        const p = document.createElement("div");
        p.className = "field-error";
        p.textContent = msg;
        el.closest(".field").appendChild(p);
      } else if (el) {
        el.setAttribute("aria-invalid", "true");
      }
    };

    if (type === "order") {
      if (get("name").length < 2) addErr("name", "الرجاء إدخال اسمك الكامل (حرفان على الأقل).");
      if (!validateContact(get("contact"))) addErr("contact", "الرجاء إدخال رقم هاتف صحيح (9 أرقام على الأقل) أو بريد إلكتروني سليم.");
      if (!get("city")) addErr("city", "الرجاء اختيار المدينة.");
      if (!get("cat")) addErr("cat", "الرجاء اختيار المجال من القائمة.");
      const budget = Number(get("budget"));
      if (!Number.isFinite(budget) || budget < 5000) addErr("budget", "الرجاء إدخال ميزانية صحيحة (5,000 ج.س. على الأقل).");
      const days = Number(get("days"));
      if (!Number.isFinite(days) || days < 1 || days > 120) addErr("days", "المدة المطلوبة يجب أن تكون بين 1 و120 يوماً.");
      if (get("details").length < 15) addErr("details", "الرجاء كتابة تفاصيل الطلب بوضوح (15 حرفاً على الأقل).");
    } else if (type === "post-project") {
      if (get("title").length < 5) addErr("title", "عنوان المشروع قصير جداً (5 أحرف على الأقل).");
      if (get("client").length < 2) addErr("client", "الرجاء إدخال اسم العميل أو الجهة.");
      if (!validateContact(get("contact"))) addErr("contact", "الرجاء إدخال رقم هاتف صحيح أو بريد إلكتروني سليم.");
      if (!get("cat")) addErr("cat", "الرجاء اختيار المجال التصميمي.");
      if (!get("city")) addErr("city", "الرجاء اختيار المدينة.");
      const bmin = Number(get("bmin"));
      const bmax = Number(get("bmax"));
      if (!Number.isFinite(bmin) || bmin < 5000) addErr("bmin", "أدخل الحد الأدنى للميزانية (5,000 ج.س. على الأقل).");
      if (!Number.isFinite(bmax) || bmax < 5000) addErr("bmax", "أدخل الحد الأعلى للميزانية (5,000 ج.س. على الأقل).");
      if (Number.isFinite(bmin) && Number.isFinite(bmax) && bmax < bmin) addErr("bmax", "أعلى ميزانية يجب أن تكون أكبر من أو تساوي أقل ميزانية.");
      const days = Number(get("days"));
      if (!Number.isFinite(days) || days < 1 || days > 180) addErr("days", "المدة المطلوبة يجب أن تكون بين 1 و180 يوماً.");
      if (get("details").length < 20) addErr("details", "وصف المشروع يجب ألا يقل عن 20 حرفاً ليكون مفيداً للمصممين.");
    } else if (type === "proposal") {
      if (!get("project")) addErr("project", "الرجاء اختيار المشروع الذي تقدم عليه.");
      if (get("name").length < 2) addErr("name", "الرجاء إدخال اسمك كمصمم.");
      if (!validateContact(get("contact"))) addErr("contact", "الرجاء إدخال رقم هاتف صحيح أو بريد إلكتروني سليم.");
      const price = Number(get("price"));
      if (!Number.isFinite(price) || price < 5000) addErr("price", "أدخل السعر المقترح بالجنيه السوداني (5,000 ج.س. على الأقل).");
      const days = Number(get("days"));
      if (!Number.isFinite(days) || days < 1 || days > 120) addErr("days", "أدخل مدة تنفيذ واقعية بين 1 و120 يوماً.");
      const revs = Number(get("revs"));
      if (!Number.isFinite(revs) || revs < 1 || revs > 15) addErr("revs", "عدد جولات التعديل يجب أن يكون بين 1 و15.");
      const pf = get("portfolio");
      if (pf && !/^https?:\/\/.+/i.test(pf)) addErr("portfolio", "رابط الأعمال يجب أن يبدأ بـ http:// أو https://");
      if (get("details").length < 20) addErr("details", "الرجاء توضيح تفاصيل العرض وخطة التنفيذ (20 حرفاً على الأقل).");
    } else {
      if (get("name").length < 2) addErr("name", "الرجاء إدخال اسمك الكامل.");
      if (!validateContact(get("contact"))) addErr("contact", "الرجاء إدخال رقم هاتف صحيح أو بريد إلكتروني سليم.");
      if (!get("city")) addErr("city", "الرجاء اختيار المدينة.");
      if (!get("cat")) addErr("cat", "الرجاء اختيار تخصصك الرئيسي.");
      if (get("title").length < 5) addErr("title", "المسمى التعريفي قصير جداً (5 أحرف على الأقل).");
      const price = Number(get("price"));
      if (!Number.isFinite(price) || price < 5000) addErr("price", "أدخل أقل سعر تبدأ به خدماتك (5,000 ج.س. على الأقل).");
      if (get("skills").length < 3) addErr("skills", "اذكر مهارة واحدة على الأقل.");
      if (get("details").length < 20) addErr("details", "النبذة يجب أن تكون 20 حرفاً على الأقل.");
    }

    if (!fd.get("ack")) {
      addErr("ack", "الرجاء تأكيد فهم آلية الدفع اليدوي وأن النموذج يجهز مسودة فقط.");
    }

    const summary = document.getElementById("form-error-summary");
    if (errors.length) {
      summary.innerHTML = `<div class="callout callout-err">
        ${icon("alert")}
        <div>
          <strong>يرجى تصحيح ${errors.length} ${errors.length === 1 ? "ملاحظة" : "ملاحظات"} قبل تجهيز المسودة:</strong>
          <ul style="margin:6px 0 0;padding-inline-start:18px">
            ${errors.map(e => `<li>${esc(e.msg)}</li>`).join("")}
          </ul>
        </div>
      </div>`;
      const firstEl = form.elements[errors[0].name];
      if (firstEl && firstEl.focus) firstEl.focus();
      return;
    }
    summary.innerHTML = "";

    const ref = `EMK-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    const now = new Date().toLocaleString("ar-EG");
    let title = "";
    let text = "";
    let localNote = "";

    if (type === "order") {
      const budget = Number(get("budget"));
      const [m1, m2, m3] = split304030(budget);
      title = `طلب خدمة — ${catName(get("cat"))}`;
      text = [
        `=== مسودة طلب خدمة | إمكان — منصة المصممين السودانيين ===`,
        `المرجع المحلي: ${ref}`,
        `التاريخ: ${now}`,
        `حالة الإرسال: مسودة محلية جاهزة للإرسال اليدوي (لم تُرسل لخادم)`,
        ``,
        `الاسم: ${get("name")}`,
        `التواصل: \u2066${get("contact")}\u2069`,
        `المدينة: ${get("city")}`,
        `المجال: ${catName(get("cat"))}`,
        `الخدمة/المصمم: ${get("target") || "مفتوح لاقتراح فريق إمكان"}`,
        `الميزانية المتوقعة: ${sdgText(budget)}`,
        `المدة المطلوبة: ${daysAr(get("days"))}`,
        ``,
        `توزيع الدفعات المقترح (30/40/30 بتحويل محلي):`,
        `- دفعة أولى (30%): ${sdgText(m1)}`,
        `- دفعة ثانية (40%): ${sdgText(m2)}`,
        `- دفعة أخيرة (30%): ${sdgText(m3)}`,
        `- عمولة المنصة (10%): ${sdgText(commOf(budget, 0.10))}`,
        ``,
        `تفاصيل الطلب:`,
        get("details")
      ].join("\n");
    } else if (type === "post-project") {
      const bmin = Number(get("bmin")), bmax = Number(get("bmax"));
      const skills = get("skills").split(/[,،]/).map(s => s.trim()).filter(Boolean);
      title = get("title");
      text = [
        `=== مسودة نشر مشروع مفتوح | إمكان — منصة المصممين السودانيين ===`,
        `المرجع المحلي: ${ref}`,
        `التاريخ: ${now}`,
        `حالة الإرسال: مسودة محلية جاهزة للإرسال اليدوي (لم تُرسل لخادم)`,
        ``,
        `عنوان المشروع: ${title}`,
        `العميل/الجهة: ${get("client")}`,
        `التواصل: \u2066${get("contact")}\u2069`,
        `المجال: ${catName(get("cat"))}`,
        `المدينة: ${get("city")}`,
        `الميزانية: ${sdgText(bmin)} إلى ${sdgText(bmax)}`,
        `المدة المطلوبة: ${daysAr(get("days"))}`,
        `المهارات: ${skills.length ? skills.join("، ") : "غير محددة"}`,
        ``,
        `وصف المشروع:`,
        get("details")
      ].join("\n");
      if (fd.get("saveLocal")) {
        const proj = {
          id: `local-proj-${Date.now()}`,
          origin: "local",
          title,
          category: get("cat"),
          description: get("details"),
          clientName: `${get("client")} (محلي)`,
          city: get("city"),
          budgetMin: bmin,
          budgetMax: bmax,
          deadlineDays: Number(get("days")),
          skills: skills.length ? skills : [catName(get("cat"))]
        };
        state.localProjects.unshift(proj);
        localNote = `تم حفظ نسخة معاينة محلية في <a href="#/project/${esc(proj.id)}">المشاريع المفتوحة</a> (داخل متصفحك فقط).`;
      }
    } else if (type === "proposal") {
      const proj = findProject(get("project"));
      const price = Number(get("price"));
      const [m1, m2, m3] = split304030(price);
      title = `عرض مجاني: ${proj ? proj.title : get("project")}`;
      text = [
        `=== مسودة عرض مجاني على مشروع | إمكان ===`,
        `المرجع المحلي: ${ref}`,
        `التاريخ: ${now}`,
        `حالة الإرسال: مسودة محلية جاهزة للإرسال اليدوي (لم تُرسل لخادم)`,
        ``,
        `المشروع: ${proj ? proj.title : get("project")}`,
        `المصمم: ${get("name")}`,
        `التواصل: \u2066${get("contact")}\u2069`,
        `السعر المقترح: ${sdgText(price)} (صافي بعد 10% عمولة: ${sdgText(price - commOf(price, 0.10))})`,
        `مدة التنفيذ: ${daysAr(get("days"))}`,
        `جولات التعديل: ${revsAr(get("revs"))}`,
        `رابط الأعمال: ${get("portfolio") || "لا يوجد"}`,
        ``,
        `الدفعات المتوقعة (30/40/30): ${sdgText(m1)} / ${sdgText(m2)} / ${sdgText(m3)}`,
        ``,
        `تفاصيل العرض:`,
        get("details")
      ].join("\n");
    } else {
      const skills = get("skills").split(/[,،]/).map(s => s.trim()).filter(Boolean);
      title = `ملف مصمم: ${get("name")}`;
      text = [
        `=== مسودة انضمام مصمم | إمكان — منصة المصممين السودانيين ===`,
        `المرجع المحلي: ${ref}`,
        `التاريخ: ${now}`,
        `حالة الإرسال: مسودة محلية جاهزة للإرسال اليدوي (لم تُرسل لخادم)`,
        ``,
        `الاسم: ${get("name")}`,
        `التواصل: \u2066${get("contact")}\u2069`,
        `المدينة: ${get("city")}`,
        `التخصص: ${catName(get("cat"))}`,
        `المسمى: ${get("title")}`,
        `السعر الابتدائي: ${sdgText(get("price"))}`,
        `المهارات: ${skills.join("، ")}`,
        ``,
        `النبذة:`,
        get("details")
      ].join("\n");
      if (fd.get("saveLocal")) {
        const cre = {
          id: `local-cre-${Date.now()}`,
          origin: "local",
          name: get("name"),
          city: get("city"),
          specialty: get("cat"),
          title: get("title"),
          bio: get("details"),
          skills,
          startingPrice: Number(get("price")),
          palette: "violet",
          seed: Math.floor(Math.random() * 90) + 10,
          portfolio: []
        };
        state.localCreators.unshift(cre);
        localNote = `تم حفظ نسخة معاينة محلية في <a href="#/creator/${esc(cre.id)}">دليل المصممين</a> (داخل متصفحك فقط).`;
      }
    }

    lastDraftObj = { id: ref, type, title, ref, createdAt: now, text };
    state.localDrafts.unshift(lastDraftObj);
    if (state.localDrafts.length > 20) state.localDrafts = state.localDrafts.slice(0, 20);
    saveState();

    const out = document.getElementById("draft-output-container");
    out.innerHTML = `<div class="draft-output" id="draft-ready-box">
      <div class="row-between">
        <div>
          <span class="badge badge-ok badge-real">تم تجهيز المسودة</span>
          <h3 style="margin-top:8px">${esc(title)}</h3>
          <span class="xs muted">المرجع المحلي: <span class="ltr-num">${esc(ref)}</span> · لم يتم الإرسال لخادم</span>
        </div>
      </div>
      ${localNote ? `<div class="callout callout-ok" style="margin-top:12px">${icon("check")}<div>${localNote}</div></div>` : ""}
      <pre class="draft-pre">${esc(text)}</pre>
      <div class="draft-actions">
        <button type="button" class="btn btn-gold" data-copy-draft>${icon("copy", "ic-sm")} نسخ المسودة</button>
        <button type="button" class="btn btn-purple" data-download-draft>${icon("download", "ic-sm")} تنزيل كملف .txt</button>
        <a class="btn btn-ghost" href="#/saved">عرض كل مسوداتي المحفوظة</a>
      </div>
    </div>`;
    out.scrollIntoView({ behavior: "smooth", block: "nearest" });
    toast("تم تجهيز المسودة للنسخ والتنزيل");
  }

  /* =====================================================================
     صفحة المحفوظات والمسودات المحلية
     ===================================================================== */
  function savedPage() {
    const favServices = state.favorites.filter(f => f.startsWith("service:")).map(f => findService(f.slice(8))).filter(Boolean);
    const favCreators = state.favorites.filter(f => f.startsWith("creator:")).map(f => findCreator(f.slice(8))).filter(Boolean);
    const favProjects = state.favorites.filter(f => f.startsWith("project:")).map(f => findProject(f.slice(8))).filter(Boolean);

    return `
      <section class="page-head">
        <div class="wrap">
          <div class="crumbs"><a href="#/">الرئيسية</a> <span>/</span> <span>المحفوظات والمسودات</span></div>
          <h1>المحفوظات والمسودات المحلية</h1>
          <p class="section-sub">كل ما هنا محفوظ داخل متصفحك فقط (localStorage) — لا يغادر جهازك ولا يُرفع لخادم.</p>
        </div>
      </section>

      <section class="section" style="padding-top:26px">
        <div class="wrap stack-lg">
          <div>
            <h2 style="margin-bottom:14px">المسودات الجاهزة (${state.localDrafts.length})</h2>
            ${state.localDrafts.length ? `<div class="stack">${state.localDrafts.map((dr, idx) => `
              <div class="panel">
                <div class="row-between">
                  <div>
                    <span class="badge badge-local">مسودة محلية</span>
                    <h3 style="margin-top:6px">${esc(dr.title)}</h3>
                    <span class="xs muted">المرجع: <span class="ltr-num">${esc(dr.ref)}</span> · ${esc(dr.createdAt)}</span>
                  </div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap">
                    <button type="button" class="btn btn-sm btn-gold" data-copy-saved="${idx}">${icon("copy", "ic-sm")} نسخ</button>
                    <button type="button" class="btn btn-sm btn-purple" data-dl-saved="${idx}">${icon("download", "ic-sm")} تنزيل</button>
                    <button type="button" class="btn btn-sm btn-danger" data-del-saved="${idx}">${icon("trash", "ic-sm")} حذف</button>
                  </div>
                </div>
              </div>
            `).join("")}</div>` : `
              <div class="callout">${icon("fileText")}<div>لا توجد مسودات محفوظة بعد. استخدم <a href="#/forms/post-project">النماذج</a> لتجهيز مسودة جديدة.</div></div>
            `}
          </div>

          ${favServices.length ? `<div><h2 style="margin-bottom:14px">الخدمات المحفوظة (${favServices.length})</h2><div class="cards-grid">${favServices.map(serviceCard).join("")}</div></div>` : ""}
          ${favCreators.length ? `<div><h2 style="margin-bottom:14px">المصممون المحفوظون (${favCreators.length})</h2><div class="cards-grid-2">${favCreators.map(creatorCard).join("")}</div></div>` : ""}
          ${favProjects.length ? `<div><h2 style="margin-bottom:14px">المشاريع المحفوظة (${favProjects.length})</h2><div class="cards-grid-2">${favProjects.map(projectCard).join("")}</div></div>` : ""}

          ${!favServices.length && !favCreators.length && !favProjects.length ? `
            <div class="callout">${icon("heart")}<div>لم تحفظ أي خدمة أو مصمم أو مشروع في المفضلة بعد.</div></div>
          ` : ""}
        </div>
      </section>
    `;
  }

  /* =====================================================================
     صفحة عن إمكان والشفافية
     ===================================================================== */
  function aboutPage() {
    return `
      <section class="page-head">
        <div class="wrap">
          <div class="crumbs"><a href="#/">الرئيسية</a> <span>/</span> <span>عن إمكان</span></div>
          <h1>عن إمكان والشفافية</h1>
          <p class="section-sub">فلسفة الهوية، واقع المرحلة الأولى، والأسئلة الشائعة بصراحة تامة.</p>
        </div>
      </section>

      <section class="section" style="padding-top:26px">
        <div class="wrap stack-lg">
          <div class="detail-layout">
            <div class="panel stack">
              <h2>فلسفة إمكان: من الإمكان إلى الواقع</h2>
              <p class="muted" style="line-height:1.85">
                إمكان هي الجسر بين الفكرة والقدرة. بُنيت لتخدم المصممين السودانيين في ظل القيود المصرفية وغياب بوابات الدفع الدولية، عبر آلية واضحة تبدأ بدفع محلي على 3 دفعات (30/40/30) ووساطة بشرية أمينة في المرحلة الأولى.
              </p>
              <div class="swatches">
                <div class="swatch"><div class="swatch-color" style="background:#1A1B3A"></div><div class="swatch-info"><strong>نيلي غامق</strong><div class="xs muted ltr-num">#1A1B3A</div></div></div>
                <div class="swatch"><div class="swatch-color" style="background:#6C4CFF"></div><div class="swatch-info"><strong>بنفسجي ملكي</strong><div class="xs muted ltr-num">#6C4CFF</div></div></div>
                <div class="swatch"><div class="swatch-color" style="background:#D4AF37"></div><div class="swatch-info"><strong>ذهبي التميز</strong><div class="xs muted ltr-num">#D4AF37</div></div></div>
              </div>
              <p class="xs muted-2">الخط العربي الرسمي: Tajawal بدون تباعد بين حروف الكلمات العربية · الإطار الذهبي المفتوح يرمز للفرصة والقدرة، والنقاط المتصلة ترمز للتحول من فكرة إلى واقع.</p>
            </div>

            <div class="panel panel-gold stack">
              <h2>الشفافية: ما يعمل الآن وما يحتاج خادم خلفي</h2>
              <ul class="check-list">
                <li>${icon("check", "ic-sm")} <span>تصفح الـ 10 مجالات، البحث، الفلاتر، الترتيب، والمقارنة بين الباقات.</span></li>
                <li>${icon("check", "ic-sm")} <span>دليل مصممين، مشاريع مفتوحة، رحلة 8 مراحل، وحاسبة 30/40/30.</span></li>
                <li>${icon("check", "ic-sm")} <span>نماذج تتحقق من المدخلات بالعربي وتجهز مسودات قابلة للنسخ والتنزيل.</span></li>
                <li>${icon("info", "ic-sm")} <span>الحسابات، قاعدة البيانات، الدفع الآلي، والمراسلات تحتاج خادماً خلفياً لاحقاً.</span></li>
              </ul>
            </div>
          </div>

          <div>
            <h2 style="margin-bottom:14px">الأسئلة الشائعة</h2>
            <div class="faq-list">
              ${D.faqs.map(f => `
                <details class="faq-item">
                  <summary>${esc(f.q)}</summary>
                  <div class="faq-body">${esc(f.a)}</div>
                </details>
              `).join("")}
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function notFoundPage(title, msg, href, btnLabel) {
    return `<section class="section">
      <div class="wrap">
        <div class="empty-state">
          <div class="empty-icon">${icon("alert", "ic-lg")}</div>
          <h1>${esc(title)}</h1>
          <p>${esc(msg)}</p>
          <a class="btn btn-gold" href="${href}">${esc(btnLabel)}</a>
        </div>
      </div>
    </section>`;
  }

  /* ---------------- الموجه الرئيسي (Hash Router) ---------------- */
  function parseRoute() {
    const raw = (location.hash || "#/").replace(/^#/, "");
    const [pathPart, qs] = raw.split("?");
    const parts = pathPart.split("/").filter(Boolean);
    const q = new URLSearchParams(qs || "");
    return { parts, q };
  }

  let lastRenderedRouteKey = "";
  function render() {
    const { parts, q } = parseRoute();
    const first = parts[0] || "home";
    const routeKey = `${first}/${parts[1] || ""}`;
    if (routeKey !== lastRenderedRouteKey) {
      selectedPkgIdx = 1;
      lastRenderedRouteKey = routeKey;
    }

    let content = "";
    let pageTitle = "إمكان — منصة المصممين السودانيين";

    switch (first) {
      case "home":
        content = homePage();
        break;
      case "services":
        content = servicesPage(q);
        pageTitle = "استكشاف الخدمات — إمكان";
        break;
      case "service":
        content = serviceDetailPage(parts[1]);
        pageTitle = "تفاصيل الخدمة — إمكان";
        break;
      case "creators":
        content = creatorsPage(q);
        pageTitle = "دليل المصممين — إمكان";
        break;
      case "creator":
        content = creatorDetailPage(parts[1]);
        pageTitle = "بروفايل المصمم — إمكان";
        break;
      case "projects":
        content = projectsPage(q);
        pageTitle = "المشاريع المفتوحة — إمكان";
        break;
      case "project":
        content = projectDetailPage(parts[1]);
        pageTitle = "تفاصيل المشروع — إمكان";
        break;
      case "journey":
        content = journeyPage(q);
        pageTitle = "رحلة المشروع (8 مراحل) — إمكان";
        break;
      case "payments":
        content = paymentsPage();
        pageTitle = "الدفع 30/40/30 ومقارنة العمولات — إمكان";
        break;
      case "forms":
        content = formsPage(parts[1] || "post-project", q);
        pageTitle = "تجهيز مسودة — إمكان";
        break;
      case "saved":
        content = savedPage();
        pageTitle = "المحفوظات والمسودات المحلية — إمكان";
        break;
      case "about":
        content = aboutPage();
        pageTitle = "عن إمكان والشفافية";
        break;
      default:
        content = notFoundPage("الصفحة غير موجودة", "الرابط الذي فتحته غير موجود في هذه النسخة.", "#/", "العودة للرئيسية");
        break;
    }

    document.title = pageTitle;
    document.getElementById("app").innerHTML = shell(first, content);

    if (first === "payments") updateCalculatorUI();
  }

  /* ---------------- الأحداث العامة (Delegation) ---------------- */
  document.addEventListener("click", e => {
    const t = e.target;

    // قائمة الموبايل
    if (t.closest("#open-menu-btn")) {
      const dr = document.getElementById("mobile-drawer");
      if (dr) { dr.classList.add("open"); dr.setAttribute("aria-hidden", "false"); document.body.style.overflow = "hidden"; }
      return;
    }
    if (t.closest("[data-close-drawer]")) {
      const dr = document.getElementById("mobile-drawer");
      if (dr) { dr.classList.remove("open"); dr.setAttribute("aria-hidden", "true"); document.body.style.overflow = ""; }
      return;
    }

    // إغلاق المودال
    if (t.closest("[data-close-modal]")) {
      closeModal();
      return;
    }

    // حفظ / إزالة من المفضلة
    const favEl = t.closest("[data-fav]");
    if (favEl) {
      const key = favEl.getAttribute("data-fav");
      const i = state.favorites.indexOf(key);
      if (i >= 0) { state.favorites.splice(i, 1); toast("تمت الإزالة من المحفوظات"); }
      else { state.favorites.push(key); toast("تم الحفظ في متصفحك"); }
      saveState();
      render();
      return;
    }

    // اختيار باقة في صفحة الخدمة
    const pkgEl = t.closest("[data-select-pkg]");
    if (pkgEl) {
      selectedPkgIdx = Number(pkgEl.getAttribute("data-select-pkg"));
      render();
      return;
    }

    // مراحل المشروع
    const stageEl = t.closest("[data-stage-idx]");
    if (stageEl && !stageEl.disabled) {
      currentStageIdx = Number(stageEl.getAttribute("data-stage-idx"));
      render();
      return;
    }

    // أزرار الحاسبة السريعة
    const preEl = t.closest("[data-calc-preset]");
    if (preEl) {
      const inp = document.getElementById("calc-amount");
      if (inp) { inp.value = preEl.getAttribute("data-calc-preset"); updateCalculatorUI(); }
      return;
    }

    // معاينة عمل من المعرض
    const workEl = t.closest("[data-open-work]");
    if (workEl) {
      const [cid, idxStr] = workEl.getAttribute("data-open-work").split(":");
      const c = findCreator(cid);
      const item = c && c.portfolio ? c.portfolio[Number(idxStr)] : null;
      if (item) {
        openModal(item.title, `
          <div class="art-frame">${artSvg(item.kind || "pattern", c.palette, (c.seed || 1) + Number(idxStr) * 7)}</div>
          <p class="muted" style="margin-bottom:10px">${esc(item.desc || "")}</p>
          ${c.origin === "demo" ? `<span class="badge badge-demo">عمل مثال توضيحي — ليس عملاً حقيقياً</span>` : ""}
        `);
      }
      return;
    }

    // نسخ/تنزيل المسودة الحالية
    if (t.closest("[data-copy-draft]") && lastDraftObj) {
      copyText(lastDraftObj.text);
      return;
    }
    if (t.closest("[data-download-draft]") && lastDraftObj) {
      downloadText(`emkan-${lastDraftObj.ref}.txt`, lastDraftObj.text);
      return;
    }

    // نسخ/تنزيل/حذف المسودات المحفوظة
    const cs = t.closest("[data-copy-saved]");
    if (cs) {
      const dr = state.localDrafts[Number(cs.getAttribute("data-copy-saved"))];
      if (dr) copyText(dr.text);
      return;
    }
    const ds = t.closest("[data-dl-saved]");
    if (ds) {
      const dr = state.localDrafts[Number(ds.getAttribute("data-dl-saved"))];
      if (dr) downloadText(`emkan-${dr.ref}.txt`, dr.text);
      return;
    }
    const delS = t.closest("[data-del-saved]");
    if (delS) {
      state.localDrafts.splice(Number(delS.getAttribute("data-del-saved")), 1);
      saveState();
      render();
      toast("تم حذف المسودة");
      return;
    }

    // حذف مشروع أو بروفايل محلي
    const delP = t.closest("[data-delete-local-project]");
    if (delP) {
      const id = delP.getAttribute("data-delete-local-project");
      state.localProjects = state.localProjects.filter(x => x.id !== id);
      saveState();
      toast("تم حذف المشروع المحلي");
      location.hash = "#/projects";
      return;
    }
    const delC = t.closest("[data-delete-local-creator]");
    if (delC) {
      const id = delC.getAttribute("data-delete-local-creator");
      state.localCreators = state.localCreators.filter(x => x.id !== id);
      saveState();
      toast("تم حذف الملف المحلي");
      location.hash = "#/creators";
      return;
    }
  });

  document.addEventListener("input", e => {
    if (e.target.id === "calc-amount") {
      updateCalculatorUI();
    }
  });

  document.addEventListener("submit", e => {
    const form = e.target;
    if (form.id === "hero-search-form") {
      e.preventDefault();
      const fd = new FormData(form);
      const p = new URLSearchParams();
      if (fd.get("q").trim()) p.set("q", fd.get("q").trim());
      if (fd.get("cat")) p.set("cat", fd.get("cat"));
      location.hash = `#/services${p.toString() ? "?" + p.toString() : ""}`;
      return;
    }
    if (form.id === "services-filter-form" || form.id === "creators-filter-form" || form.id === "projects-filter-form") {
      e.preventDefault();
      const fd = new FormData(form);
      const p = new URLSearchParams();
      for (const [k, v] of fd.entries()) {
        if (String(v).trim()) p.set(k, String(v).trim());
      }
      const route = form.id.replace("-filter-form", "");
      location.hash = `#/${route}${p.toString() ? "?" + p.toString() : ""}`;
      return;
    }
    if (form.id === "emkan-draft-form") {
      e.preventDefault();
      handleDraftSubmit(form);
    }
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      closeModal();
      const dr = document.getElementById("mobile-drawer");
      if (dr && dr.classList.contains("open")) {
        dr.classList.remove("open");
        dr.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
      }
    }
  });

  window.addEventListener("hashchange", () => {
    render();
    window.scrollTo({ top: 0, behavior: "auto" });
  });

  render();
})();
