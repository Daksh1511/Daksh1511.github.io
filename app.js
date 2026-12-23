/* Portfolio interface. All pasted or typed text is handled as plain text (textContent only), kept in memory, and never sent anywhere. */
(function () {
  "use strict";
  const D = window.PORTFOLIO_DATA, E = window.PortfolioEngine, C = D.copy;
  const engine = E.createEngine({ cards: D.cards, skills: D.skills }, C);
  const cardById = Object.fromEntries(D.cards.map(c => [c.id, c]));
  document.documentElement.classList.add("js");
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, attrs, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v); } for (const kid of kids.flat()) { if (kid == null || kid === false) continue; e.append(kid.nodeType ? kid : document.createTextNode(String(kid))); } return e; };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = { get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } }, del(k) { try { sessionStorage.removeItem(k); } catch { /* */ } } };
  const session = store.get("dp-session") || {};
  const save = () => store.set("dp-session", session);
  const toast = msg => { const t = el("div", { class: "toast", role: "status", text: msg }); document.body.append(t); setTimeout(() => t.remove(), 2200); };
  let pendingHL = null;

  /* ---------- highlight helpers (text nodes only) ---------- */
  function hlFragment(text, terms) {
    const frag = document.createDocumentFragment(); const ts = (terms || []).filter(Boolean).sort((a, b) => b.length - a.length);
    if (!ts.length) { frag.append(text); return frag; }
    const re = new RegExp(ts.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "i"); const m = re.exec(text);
    if (!m) { frag.append(text); return frag; }
    frag.append(text.slice(0, m.index), el("mark", { text: m[0] }), text.slice(m.index + m[0].length)); return frag;
  }
  function flashIn(root, terms) {
    const ts = (terms || []).filter(Boolean); if (!ts.length) return;
    const re = new RegExp(ts.sort((a, b) => b.length - a.length).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "i");
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement && !n.parentElement.closest("script,style,mark,summary,button,select,option") && re.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
    const n = w.nextNode(); if (!n) return; const m = re.exec(n.nodeValue);
    const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const mark = el("mark", { class: "flash" }); r.surroundContents(mark);
    setTimeout(() => { if (mark.parentNode) mark.replaceWith(...mark.childNodes); }, 4500);
  }

  /* ---------- navigation, menu, copy, print ---------- */
  const menuBtn = $("#menu-btn"), nav = $("#site-nav");
  menuBtn.addEventListener("click", () => { const o = nav.classList.toggle("open"); menuBtn.setAttribute("aria-expanded", String(o)); });
  nav.addEventListener("click", e => { if (e.target.closest("a")) { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); } });
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-copy]"); if (!b) return;
    const url = location.href.split("#")[0] + (b.dataset.copy || "");
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast("Link copied"), () => { const t = el("textarea", { "aria-hidden": "true", style: "position:fixed;opacity:0" }); t.value = url; document.body.append(t); t.select(); try { document.execCommand("copy"); toast("Link copied"); } catch { toast(url); } t.remove(); });
  });
  $("#print-page").addEventListener("click", () => window.print());
  window.addEventListener("afterprint", () => document.body.classList.remove("printing-results"));

  /* ---------- hero diagram ---------- */
  (function hero() {
    const I = C.heroInputs, host = $("#hero-svg");
    const wide = (() => {
      const ys = I.map((_, i) => 40 + i * 72); let g = "";
      I.forEach((h, i) => g += `<path class="trace" data-id="${h.id}" pathLength="1" d="M168 ${ys[i]} C 250 ${ys[i]}, 250 200, 310 200"/>`);
      g += `<path class="trace" pathLength="1" d="M440 200 C 465 200, 465 105, 490 105"/><path class="trace" pathLength="1" d="M440 200 C 465 200, 465 295, 490 295"/>`;
      I.forEach((h, i) => g += `<circle class="node" data-id="${h.id}" cx="22" cy="${ys[i]}" r="11"/><text class="lbl" data-id="${h.id}" x="42" y="${ys[i] + 5}">${h.label}</text>`);
      g += `<rect class="model" x="310" y="150" width="130" height="100" rx="12"/><text class="modeltxt" x="375" y="196" text-anchor="middle">Combined</text><text class="modeltxt" x="375" y="217" text-anchor="middle">traffic model</text>`;
      g += `<rect class="out" x="490" y="66" width="146" height="78" rx="10"/><text class="lbl" x="563" y="98" text-anchor="middle">Signal timing</text><text class="lbl sm" x="563" y="122" text-anchor="middle">50+ intersections</text>`;
      g += `<rect class="out" x="490" y="256" width="146" height="78" rx="10"/><text class="lbl" x="563" y="288" text-anchor="middle">Bus routing</text><text class="lbl sm" x="563" y="312" text-anchor="middle">5,000+ buses</text>`;
      g += `<text class="lbl sm" x="320" y="378" text-anchor="middle">SCHEMATIC · five inputs, one model, two decisions</text>`;
      return `<svg class="wide" viewBox="0 0 640 392" role="img" aria-label="Schematic: five input feeds (${I.map(h => h.label).join(", ")}) flow into a combined traffic model, which informs signal timing for more than 50 intersections and routing for more than 5,000 buses.">${g}</svg>`;
    })();
    const alt = (() => {
      const ys = I.map((_, i) => 24 + i * 40); let g = "";
      I.forEach((h, i) => g += `<path class="trace" data-id="${h.id}" pathLength="1" d="M128 ${ys[i]} C 190 ${ys[i]}, 190 232, 190 262"/>`);
      g += `<path class="trace" pathLength="1" d="M190 330 C 190 360, 100 360, 100 392"/><path class="trace" pathLength="1" d="M190 330 C 190 360, 270 360, 270 392"/>`;
      I.forEach((h, i) => g += `<circle class="node" data-id="${h.id}" cx="16" cy="${ys[i]}" r="9"/><text class="lbl" data-id="${h.id}" x="34" y="${ys[i] + 4}">${h.label}</text>`);
      g += `<rect class="model" x="110" y="262" width="160" height="68" rx="12"/><text class="modeltxt" x="190" y="292" text-anchor="middle">Combined</text><text class="modeltxt" x="190" y="310" text-anchor="middle">traffic model</text>`;
      g += `<rect class="out" x="14" y="392" width="170" height="58" rx="10"/><text class="lbl" x="99" y="416" text-anchor="middle">Signal timing</text><text class="lbl sm" x="99" y="435" text-anchor="middle">50+ intersections</text>`;
      g += `<rect class="out" x="196" y="392" width="150" height="58" rx="10"/><text class="lbl" x="271" y="416" text-anchor="middle">Bus routing</text><text class="lbl sm" x="271" y="435" text-anchor="middle">5,000+ buses</text><text class="lbl sm" x="180" y="474" text-anchor="middle">SCHEMATIC</text>`;
      return `<svg class="alt" viewBox="0 0 360 484" role="img" aria-label="Schematic, vertical: five input feeds flow into a combined traffic model, then to signal timing and bus routing.">${g}</svg>`;
    })();
    host.innerHTML = wide + alt; host.classList.add("draw");
    const set = id => { host.dataset.active = id; $$("[data-id]", host).forEach(n => n.classList.toggle("on", n.dataset.id === id)); $$(".chip[data-input]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.input === id))); $("#hero-ctx").textContent = I.find(h => h.id === id).text; };
    $$(".chip[data-input]").forEach(b => b.addEventListener("click", () => set(b.dataset.input))); set(I[0].id);
  })();

  /* ---------- experience timeline ---------- */
  (function timeline() {
    const host = $("#timeline"), t0 = 2020 * 12 + 8, t1 = 2027 * 12 + 7, X = ym => { const [y, m] = ym.split("-").map(Number); return 40 + ((y * 12 + m - 1) - t0) / (t1 - t0) * 820; };
    const bars = [["IIT Goa · B.Tech. (CS and Engineering)", "2020-11", "2024-05", 40, "#E2EEE9", "var(--teal)"], ["CDPG internship", "2023-05", "2023-11", 92, "#F6E3DC", "var(--orange)"], ["CDPG Data Scientist", "2024-06", "2026-06", 92, "var(--orange)", "var(--orange)"]];
    let g = ""; for (let y = 2021; y <= 2027; y++) g += `<line class="gridl" x1="${X(y + "-01")}" x2="${X(y + "-01")}" y1="20" y2="168"/><text class="txt m" x="${X(y + "-01")}" y="186" text-anchor="middle">${y}</text>`;
    bars.forEach(([l, a, b, y, fill, stroke]) => { g += `<rect x="${X(a)}" y="${y}" width="${X(b) - X(a)}" height="26" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="2"/><text class="txt b" x="${X(a) + 4}" y="${y - 6}">${l}</text>`; });
    g += `<path d="M${X("2027-05")} 138 l9 9 l-9 9 l-9 -9z" fill="#fff" stroke="var(--ink)" stroke-width="2"/><text class="txt b" x="${X("2027-05") - 14}" y="152" text-anchor="end">M.S. Business Analytics, UT Austin · expected May 2027</text>`;
    host.innerHTML = `<svg class="tl-svg" viewBox="0 0 900 196" role="img" aria-label="Timeline: B.Tech. at IIT Goa November 2020 to May 2024; CDPG internship May to November 2023; CDPG Data Scientist June 2024 to June 2026; M.S. expected May 2027.">${g}</svg>
    <ol class="tl-list"><li>Nov 2020 – May 2024 · B.Tech., IIT Goa</li><li>May – Nov 2023 · Intern, CDPG</li><li>Jun 2024 – Jun 2026 · Data Scientist, CDPG</li><li>Expected May 2027 · M.S. Business Analytics, UT Austin McCombs</li></ol>`;
  })();

  /* ---------- view toggle, lens, archive ---------- */
  function setView(v) { document.body.dataset.view = v; $$("[data-view-btn]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.viewBtn === v))); session.view = v; save(); }
  $$("[data-view-btn]").forEach(b => b.addEventListener("click", () => setView(b.dataset.viewBtn)));
  setView(session.view || "quick");

  // The gallery and the full article share one permanent URL per project.
  const gallery = $("#gallery"), studies = $("#studies");
  const covers = new Map($$("[data-case]").map(a => [a.dataset.case, a]));
  function organize() {
    for (const article of $$(".project", list)) gallery.append(covers.get(article.id));
  }
  function showStudy(article) {
    studies.classList.toggle("is-open", !!article);
    gallery.hidden = !!article;
    for (const project of defaultOrder) project.classList.toggle("is-current", project === article);
    $(".sorter").hidden = !!article;
    lensBox.hidden = !!article || !lensSel.value;
    $("#proj-h").textContent = article ? "Project study" : "Selected projects";
  }
  $("#return-work").addEventListener("click", () => {
    const active = $(".is-current", list);
    history.pushState(null, "", "#projects");
    showStudy(null);
    const tile = active && covers.get(active.id);
    if (tile) { tile.focus({preventScroll:true}); tile.scrollIntoView({block:"center"}); }
  });

  const lensSel = $("#lens"), lensBox = $("#lens-box"), list = $("#project-list"); lensSel.disabled = false;
  const defaultOrder = $$(".project", list);
  function applyLens(id) {
    session.lens = id || null; save(); lensSel.value = id || "";
    $$(".lens-reason").forEach(p => { p.hidden = true; p.textContent = ""; });
    const L = C.lenses.find(l => l.id === id);
    if (!L) { defaultOrder.forEach(p => list.append(p)); organize(); lensBox.hidden = true; lensBox.replaceChildren(); return; }
    const rank = pid => { const a = L.lead.indexOf(pid); if (a >= 0) return a; const b = L.next.indexOf(pid); if (b >= 0) return 10 + b; return 100 + defaultOrder.findIndex(p => p.id === pid); };
    [...defaultOrder].sort((a, b) => rank(a.id) - rank(b.id)).forEach(p => list.append(p));
    organize();
    defaultOrder.forEach(p => { const r = L.reasons[p.id]; const rp = $(".lens-reason", p); if (r && rp && (L.lead.includes(p.id) || L.next.includes(p.id))) { rp.textContent = "For this role: " + r; rp.hidden = false; } });
    const li = (pid, tag) => el("li", {}, el("a", { href: "#" + pid }, cardById[pid].title), L.reasons[pid] ? " — " + L.reasons[pid] : "");
    lensBox.replaceChildren(el("p", { class: "q", text: L.leadin }), el("p", { class: "txt", text: "Start here" }), el("ol", {}, L.lead.map(li)), el("p", { class: "txt", text: "Then" }), el("ul", {}, L.next.map(li)), el("p", { class: "bnd", text: "Worth explaining: " + L.boundary }));
    lensBox.hidden = false;
  }
  lensSel.addEventListener("change", () => applyLens(lensSel.value));
  applyLens(session.lens || "");

  const aq = $("#arch-q"), acount = $("#arch-count"), minis = $$("#arch-list .mini"); aq.disabled = false;
  function filterArchive() {
    const q = aq.value.toLowerCase().trim().split(/\s+/).filter(Boolean); let n = 0;
    minis.forEach(m => { const ok = q.every(t => m.dataset.search.includes(t)); m.hidden = !ok; if (ok) n++; });
    acount.textContent = q.length ? `${n} of ${minis.length} shown` : "";
  }
  aq.addEventListener("input", filterArchive);

  /* ---------- results panel ---------- */
  const resultsSec = $("#results"), resultsBody = $("#results-body");
  function showResults(nodes, mode) {
    resultsBody.replaceChildren(...nodes); resultsSec.hidden = false; session.mode = mode; save();
    if (location.hash !== "#results") history.pushState({ r: 1 }, "", "#results");
    $("#results-h").focus({ preventScroll: true }); resultsSec.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }
  $("#results-close").addEventListener("click", () => {
    const wasJD = session.mode === "jd";
    resultsSec.hidden = true; session.mode = null; session.q = null; save();
    history.replaceState(null, "", wasJD ? "#match" : "#skills");
    if(wasJD) openMatch(); else $("#q").focus();
  });

  /* ---------- single search ---------- */
  const qIn = $("#q"), sugg = $("#suggest"), form = $("#searchform");
  const pool = []; D.cards.forEach(c => pool.push({ t: "Project", label: c.title, id: c.id, alias: (C.cards[c.id]?.aliases || []) }));
  Object.entries(D.skills).forEach(([k, v]) => pool.push({ t: v.status === "supported" ? "Skill" : v.status === "unverified" ? "No example" : "Listed", label: k, skill: k, alias: v.aliases }));
  let sel = -1, items = [], timer;
  const closeSug = () => { sugg.hidden = true; qIn.setAttribute("aria-expanded", "false"); qIn.removeAttribute("aria-activedescendant"); sel = -1; };
  function suggest() {
    const q = qIn.value.trim().toLowerCase(); if (!q) return closeSug();
    items = pool.map(p => { const names = [p.label, ...(p.alias || [])].map(s => s.toLowerCase()); let sc = 0; for (const n of names) { if (n === q) sc = Math.max(sc, 100); else if (n.startsWith(q)) sc = Math.max(sc, 60); else if (n.split(/[\s/-]+/).some(w => w.startsWith(q))) sc = Math.max(sc, 40); else if (q.length > 2 && n.includes(q)) sc = Math.max(sc, 20); } return { p, sc }; }).filter(x => x.sc).sort((a, b) => b.sc - a.sc || (a.p.t === "Project" ? -1 : 1)).slice(0, 7).map(x => x.p);
    sugg.replaceChildren(...items.map((p, i) => el("li", { role: "option", id: "sg" + i, "aria-selected": "false", onmousedown: e => { e.preventDefault(); pick(p); } }, el("span", { class: "t", text: p.t }), el("span", { text: p.label }))));
    sugg.hidden = !items.length; qIn.setAttribute("aria-expanded", String(!!items.length)); sel = -1;
  }
  function move(d) { if (sugg.hidden) return; sel = (sel + d + items.length) % items.length; $$("li", sugg).forEach((li, i) => li.setAttribute("aria-selected", String(i === sel))); qIn.setAttribute("aria-activedescendant", "sg" + sel); }
  function pick(p) { closeSug(); qIn.value = p.label; if (p.id) go(p.id, [p.label]); else runSearch(p.label); }
  qIn.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(suggest, 120); });
  qIn.addEventListener("keydown", e => { if (e.key === "ArrowDown") { e.preventDefault(); move(1); } else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); } else if (e.key === "Escape") closeSug(); else if (e.key === "Enter" && sel >= 0) { e.preventDefault(); pick(items[sel]); } });
  qIn.addEventListener("blur", () => setTimeout(closeSug, 120));
  form.addEventListener("submit", e => { e.preventDefault(); closeSug(); runSearch(qIn.value); });
  $$("[data-example-q]").forEach(b => b.addEventListener("click", () => { qIn.value = b.dataset.exampleQ; runSearch(b.dataset.exampleQ); }));
  $("#open-search").addEventListener("click", () => { $("#skills").scrollIntoView({ behavior: reduced ? "auto" : "smooth" }); qIn.focus({ preventScroll: true }); });
  document.addEventListener("keydown", e => {
    const t = e.target, typing = t && (t.matches("input,textarea,select") || t.isContentEditable);
    if ((e.key === "/" && !typing && !e.ctrlKey && !e.metaKey) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) { e.preventDefault(); $("#skills").scrollIntoView({ behavior: "auto" }); qIn.focus(); qIn.select(); }
  });

  const link = (id, text, terms) => el("a", { href: "#" + id, onclick: () => { pendingHL = { terms: terms || [] }; } }, text);
  function resItem(r, cls) {
    return el("article", { class: "res " + (cls || "") }, el("h4", {}, link(r.id, r.heading, [r.matched, r.skill])), el("p", { class: "src", text: `${r.how} · ${r.when}` }), el("p", {}, hlFragment(r.sentence || "", [r.matched, r.skill])),
      r.proof && r.proof[0] ? el("p", { class: "src" }, "Public proof: ", el("a", { href: r.proof[0], rel: "noopener", text: "open the live case study" })) : null);
  }
  const group = (title, nodes) => nodes.length ? el("div", { class: "rgroup" }, el("h3", { text: title }), nodes) : null;
  function runSearch(raw) {
    const q = (raw || "").trim(); session.q = q.slice(0, 200); save();
    if (!q) { showResults([el("p", { text: "Type a skill, project or result to search." })], "single"); return; }
    const r = engine.search(q);
    const total = r.exact.length + r.skills.length + r.phrases.length + r.org.length + r.measure.length + r.related.length;
    if (r.exact.length === 1 && !r.skills.length && !r.org.length && r.phrases.every(p => p.id === r.exact[0].id)) { go(r.exact[0].id, [r.exact[0].matched]); return; }
    const nodes = [];
    nodes.push(el("p", { class: "note", text: total || r.gaps.length || r.listed.length ? `Results for “${q}”` : "" }));
    const skillGroups = {}; r.skills.forEach(x => (skillGroups[x.skill] = skillGroups[x.skill] || []).push(x));
    nodes.push(group("Projects", r.exact.map(x => resItem(x))));
    Object.entries(skillGroups).forEach(([sk, arr]) => { const tl = engine.skillTimeline(sk); nodes.push(group(`Skill · ${sk}`, [el("p", { class: "note", text: durationText(tl) }), ...arr.map(x => resItem(x))])); });
    nodes.push(group("Matches a related phrase", r.phrases.map(x => resItem(x))));
    nodes.push(group("Mentioned as context", [el("p", { class: "note", text: "A mention shows where a data source or tool appears. It does not mean employment at that organization." }), ...r.org.map(x => resItem(x))]));
    nodes.push(group("Matches a number", r.measure.map(x => resItem(x))));
    nodes.push(group("Related text", r.related.map(x => resItem(x))));
    r.listed.forEach(x => nodes.push(group("Listed on resume", [el("article", { class: "res listed" }, el("h4", { text: x.skill }), el("p", { text: x.label + ". Duration unknown." }), el("p", {}, el("a", { href: "#skills-listed", text: "See the tools section" })))])));
    r.gaps.forEach(x => nodes.push(group("No documented example", [el("article", { class: "res gap" }, el("h4", { text: x.skill }), el("p", { text: "I couldn’t find a documented example for that term." }), x.related.length ? el("div", { class: "related-box" }, el("strong", { text: "Related, not a substitute. " }), x.note + " ", x.related.map((c, i) => [i ? ", " : "", el("a", { href: c.href, text: c.title })])) : null)])));
    if (!nodes.some(Boolean) || (!total && !r.gaps.length && !r.listed.length)) nodes.length = 0, nodes.push(el("p", { text: "I couldn’t find a documented example for that term." }), el("p", { class: "note", text: "Try a skill name, a project title, or a number from a result." }));
    nodes.push(el("p", {}, el("button", { type: "button", class: "linkbtn", onclick: () => openMatch() }, "Paste a full job description instead")));
    showResults(nodes.filter(Boolean), "single");
  }

  /* ---------- duration wording ---------- */
  function durationText(tl) {
    const w = tl.roleWindows; if (!w.length) return "Project or coursework evidence only. No paid-role window is documented for this term, so duration is unknown.";
    const nm = x => x.label.includes("internship") ? `${x.months}-month internship window` : `${x.months}-month role at CDPG`;
    if (w.length === 1) return (w[0].label.includes("internship") ? "Documented in a " : "Documented in a ") + nm(w[0]) + ". A role window is not a log of daily use.";
    return `Documented in two role windows: ${w.map(nm).join(" and ")} (${tl.employmentWindowMonths} elapsed months in total, non-overlapping). A role window is not a log of daily use.`;
  }
  function tlSvg(tl) {
    const a = 2022 * 12, b = 2027 * 12 + 1, X = ym => { const [y, m] = ym.split("-").map(Number); return 20 + ((y * 12 + m - 1) - a) / (b - a) * 560; };
    let g = ""; for (let y = 2022; y <= 2027; y++) g += `<line class="gridl" x1="${X(y + "-01")}" x2="${X(y + "-01")}" y1="8" y2="56"/><text class="txt m" x="${X(y + "-01")}" y="72" text-anchor="middle" style="font-size:10px">${y}</text>`;
    tl.roleWindows.forEach(r => g += `<rect x="${X(r.interval[0])}" y="14" width="${Math.max(6, X(r.interval[1]) - X(r.interval[0]))}" height="14" rx="3" fill="var(--teal)"/>`);
    tl.otherDated.forEach(o => g += `<rect x="${X(o.interval[0])}" y="34" width="${Math.max(6, X(o.interval[1]) - X(o.interval[0]))}" height="10" rx="3" fill="#fff" stroke="var(--ink)" stroke-width="1.5"/>`);
    tl.artifacts.forEach(o => o.months.forEach(m => g += `<circle cx="${X(m)}" cy="49" r="4.5" fill="#fff" stroke="var(--orange)" stroke-width="2"/>`));
    const wrap = el("div", { class: "tl" }); wrap.innerHTML = `<svg viewBox="0 0 600 80" role="img" aria-label="Evidence timeline for ${tl.skill.replace(/[<>&"]/g, "")}">${g}</svg>`; return wrap;
  }

  /* ---------- job description matching ---------- */
  const EXAMPLES = [
    ["Analytics enablement", "Python, SQL, stakeholder communication, dashboards, Snowflake. Tableau preferred. dbt a plus."],
    ["Applied ML", "Python, PyTorch, time series, forecasting, transformers, model evaluation, XGBoost, A/B testing."],
    ["Operations research", "Optimization, routing, simulation, SQL, Gurobi, linear programming and causal inference."],
    ["Retrieval and ranking", "NLP, embeddings, information retrieval, LLMs, recommendation systems, Docker, Spark."],
    ["Business analysis", "Excel, dashboards, data quality, stakeholder communication, Power BI, Salesforce."],
    ["Alternatives and preferences", "Required: Python or R, SQL, and 3 years in a similar role. Nice to have: Tableau."],
    ["Negation", "No Spark experience required. We use JavaScript. Familiarity with Java is a plus."],
    ["Unverified terms", "dbt, Airflow, causal inference, credit underwriting."]
  ];
  const jd = $("#jd");
  let state = null; // {items, setAside, review, skipped, instructionLike}
  function openMatch(focus = true) {
    $("#match").scrollIntoView({ behavior: "instant", block: "start" });
    if (focus) {
      jd.focus({ preventScroll: true });
      jd.scrollIntoView({ behavior: "instant", block: "nearest" });
    }
  }
  $("#cta-match").addEventListener("click", e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash !== "#match") history.pushState(null, "", "#match");
    openMatch();
  });
  $("#jd-examples").append(...EXAMPLES.map(([n, t]) => el("button", { type: "button", class: "chip", text: n, onclick: () => { jd.value = t; updateCount(); analyze(); } })));
  $("#jd-example").addEventListener("click", () => { jd.value = EXAMPLES[0][1]; updateCount(); analyze(); });
  const updateCount = () => { $("#jd-count").textContent = `${jd.value.length.toLocaleString("en-US")} / 30,000`; };
  jd.addEventListener("input", updateCount);
  $("#jd-clear").addEventListener("click", () => { jd.value = ""; updateCount(); state = null; session.jd = null; session.mode = null; save(); resultsSec.hidden = true; jd.focus(); });
  $("#jd-run").addEventListener("click", analyze);
  function analyze() {
    if (!jd.value.trim()) { jd.focus(); return; }
    tab = "all";
    let a; try { a = engine.analyzeJD(jd.value); } catch (e) { toast(e.message || "Could not read that text"); return; }
    session.q = null; if (a.empty && !a.items.length) { state = null; showResults([el("h3", { text: "No recognized terms" }), el("p", { text: jd.value.trim() ? "Nothing in that text matched a term this portfolio tracks. Check the text, or try a shorter requirements list." : "Paste a job description above, or try an example." }), a.instructionLike ? el("p", { class: "note", text: `${a.instructionLike} line${a.instructionLike === 1 ? "" : "s"} looked like instructions to software and were ignored.` }) : null, exampleRow()], "jd"); return; }
    state = a; persistJD(); renderJD(); 
  }
  function exampleRow() { return el("div", { class: "tabs" }, EXAMPLES.slice(0, 4).map(([n, t]) => el("button", { type: "button", text: n, onclick: () => { jd.value = t; updateCount(); analyze(); } }))); }
  const persistJD = () => { session.jd = state ? engine.sessionState(state.items) : null; save(); };

  let tab = "all";
  function renderJD() {
    const ev = engine.evaluate(state.items), c = ev.counts, nodes = [];
    const summary = el("section", { class: "match-summary", "aria-labelledby": "match-summary-title" });
    summary.append(el("div", { class: "summary-overview" },
      el("span", { class: "summary-kicker", text: "What the posting asks for" }),
      el("p", { class: "summary-fraction" }, el("strong", { text: String(c.supported) }), el("span", { text: " / " + c.recognized })),
      el("h3", { id: "match-summary-title", text: c.recognized ? (c.supported === c.recognized ? "Examples for every recognized skill" : c.supported ? "Skills with documented examples" : "No skill examples found yet") : "No recognized skills yet" }),
      el("p", { class: "summary-copy", text: c.recognized ? c.supported + " of " + c.recognized + " recognized skills have a project or work example. " + (c.listed ? c.listed + " appear on the resume without a dated example. " : "") + (c.unverified ? c.unverified + " have no example in the portfolio yet." : "") : "Try a sample description or edit the detected terms below." })
    ));
    const plot = el("div", { class: "coverage-plot", role: "group", "aria-label": "Skill evidence by job-description category" });
    plot.append(el("h4", { text: "Evidence by requirement type" }), el("p", { class: "plot-hint", text: "Each bar shows which skills have work examples, appear on the resume, or need review." }));
    plot.append(el("div", { class: "plot-legend", "aria-label": "Chart legend" },
      ...[["supported", "Work or project example"], ["listed", "Resume only"], ["unverified", "No example found"]].map(([kind, label]) => el("span", { class: "legend-item" }, el("i", { class: "legend-swatch " + kind, "aria-hidden": "true" }), label))));
    for (const [key, label] of [["required", "Required"], ["preferred", "Preferred"], ["other", "Also mentioned"]]) {
      const group = ev.concepts.filter(x => x.category === key), total = group.length;
      if (!total) continue;
      const supported = group.filter(x => x.cls === "supported").length, listed = group.filter(x => x.cls === "listed").length, unverified = group.filter(x => x.cls === "unverified").length;
      const row = el("div", { class: "coverage-row" });
      row.append(el("div", { class: "coverage-row-label" }, el("span", { text: label }), el("strong", { text: String(total) })));
      const bar = el("div", { class: "coverage-bar", role: "img", "aria-label": label + ": " + supported + " with work examples, " + listed + " on resume only, " + unverified + " without an example, " + total + " total" });
      for (const [kind, count] of [["supported", supported], ["listed", listed], ["unverified", unverified]]) if (count) bar.append(el("span", { class: "bar-segment " + kind, style: "width:" + count / Math.max(total, 1) * 100 + "%", "aria-hidden": "true" }));
      if (!total) bar.append(el("span", { class: "bar-empty", "aria-hidden": "true" }));
      row.append(bar, el("span", { class: "coverage-count", text: supported + " / " + total + " examples" })); plot.append(row);
    }
    summary.append(plot); nodes.push(summary);
    ev.orGroups.forEach(g => nodes.push(el("div", { class: "or-summary" }, el("strong", { text: "Alternative requirements" }), el("p", {}, el("b", { text: g.skills.join(" or ") }), " — " + (g.anyCovered ? "at least one alternative has a documented example." : "No alternative has a documented example yet.")))));
    // detected terms
    const termList = el("ul", { class: "termlist" }, state.items.map((it, idx) => {
      const selc = el("select", { "aria-label": "Category for " + it.skill }, [["required", "Required"], ["preferred", "Preferred"], ["other", "Other mention"]].map(([v, t]) => el("option", { value: v, text: t, selected: it.category === v })));
      selc.addEventListener("change", () => { it.category = selc.value; persistJD(); renderJD(); });
      return el("li", { class: "term" }, el("span", { class: "nm", text: it.skill }), selc, el("span", { class: "note", text: `${it.mentions} mention${it.mentions === 1 ? "" : "s"}` }), el("button", { type: "button", class: "linkbtn", text: "Remove", "aria-label": "Remove " + it.skill, onclick: () => { state.items.splice(idx, 1); persistJD(); renderJD(); } }), it.excerpt ? el("p", { class: "ex", text: "From: " + it.excerpt }) : null);
    }));
    const addIn = el("input", { type: "text", id: "add-term", list: "term-list", placeholder: "Add a term, e.g. SQL", "aria-label": "Add a term" });
    const dl = el("datalist", { id: "term-list" }, Object.keys(D.skills).map(k => el("option", { value: k })));
    const addBtn = el("button", { type: "button", class: "btn small", text: "Add", onclick: () => { const h = engine.match(addIn.value).hits[0]; if (!h) { toast("Not a recognized term"); return; } if (!state.items.some(i => i.skill === h.skill)) state.items.push({ skill: h.skill, category: "other", mentions: 1, excerpt: "Added by you", orGroup: null, years: null }); persistJD(); renderJD(); } });
    if (state.setAside.length) nodes.push(el("div", { class: "rgroup" }, el("h3", { text: "Set aside" }), el("ul", { class: "termlist" }, state.setAside.map((x, idx) => el("li", { class: "term" }, el("span", { class: "nm", text: x.skill }), el("span", { class: "note", text: x.reason }), el("button", { type: "button", class: "linkbtn", text: "Restore", onclick: () => { state.items.push({ skill: x.skill, category: "other", mentions: 1, excerpt: x.excerpt, orGroup: null, years: null }); state.setAside.splice(idx, 1); persistJD(); renderJD(); } }), el("p", { class: "ex", text: "From: " + x.excerpt }))))));
    if (state.instructionLike) nodes.push(el("p", { class: "note", text: `${state.instructionLike} line${state.instructionLike === 1 ? "" : "s"} looked like instructions to software and were ignored. Pasted text is only ever read as plain text.` }));
    if (state.skippedSections && state.skippedSections.length) nodes.push(el("p", { class: "note", text: "Left out of the analysis: " + [...new Set(state.skippedSections)].join(", ") + "." }));
    // tabs
    const tabs = [["all", "All examples"], ["experience", "Experience"], ["projects", "Projects"], ["coursework", "Coursework"], ["gaps", "Skills to build"]];
    nodes.push(el("section", { class: "evidence-section", "aria-labelledby": "evidence-heading" },
      el("div", { class: "evidence-head" }, el("div", {}, el("p", { class: "summary-kicker", text: "Portfolio evidence" }), el("h3", { id: "evidence-heading", text: tab === "gaps" ? "Skills to build" : "Relevant work" })),
        el("span", { class: "evidence-total", text: tab === "gaps" ? ev.concepts.filter(x => x.cls === "unverified").length + " skills" : ev.cards.length + " examples" })),
      el("div", { class: "tabs", role: "group", "aria-label": "Filter evidence examples" }, tabs.map(([k, t]) => el("button", { type: "button", "aria-pressed": String(tab === k), text: t, onclick: () => { tab = k; renderJD(); } })))
    ));
    const keep = x => tab === "all" || (tab === "experience" && x.card.evidence === "employment") || (tab === "projects" && /team|resume|archive/.test(x.card.evidence)) || (tab === "coursework" && x.card.evidence === "coursework");
    if (tab !== "gaps") {
      const top = ev.top.filter(keep);
      const rest = ev.cards.filter(x => keep(x) && !ev.top.includes(x));
      if (top.length || rest.length) nodes.push(el("div", { class: "evidence-cards" }, [...top, ...rest].map(cardResult)));
      else nodes.push(el("p", { class: "empty-evidence", text: "No examples in this category yet. Try All examples to see the closest documented work." }));
    } else if (!ev.concepts.some(x => x.cls === "unverified")) {
      nodes.push(el("p", { class: "empty-evidence", text: "Every recognized term has at least one portfolio or resume example." }));
    }
    nodes.push(el("details", { class: "concept-details" }, el("summary", { text: "See skill-by-skill evidence · " + ev.concepts.length }), ev.concepts.filter(x => tab !== "gaps" || x.cls === "unverified").map(conceptRow)));
    nodes.push(el("details", { class: "advanced-review" }, el("summary", { text: "Review detected terms · " + state.items.length }), el("p", { class: "note", text: "Adjust categories, remove false matches or add a recognized skill." }), termList, el("div", { class: "row" }, addIn, dl, addBtn)));
    if (state.review.length) nodes.push(el("div", { class: "rgroup rev" }, el("h3", { text: "Review manually" }), el("p", { class: "note", text: "Lines with no recognized term, lengths of experience, education or logistics. Edit a line and check it again if you like." }), state.review.map((r, idx) => { const inp = el("input", { type: "text", value: r.text, "aria-label": "Text to check", maxlength: 300 }); return el("div", { class: "res gap" }, el("p", { class: "src", text: r.kind[0].toUpperCase() + r.kind.slice(1) + " · " + r.note }), inp, el("button", { type: "button", class: "btn small", text: "Check this text", onclick: () => { const a2 = engine.analyzeJD(inp.value); let n = 0; a2.items.forEach(i => { if (!state.items.some(x => x.skill === i.skill)) { state.items.push(i); n++; } }); if (n) { persistJD(); renderJD(); } else toast("No new terms found"); } })); })));
    nodes.push(el("div", { class: "row" }, el("button", { type: "button", class: "btn", text: "Print these matches", onclick: () => { document.body.classList.add("printing-results"); window.print(); } }), el("button", { type: "button", class: "btn", text: "Clear and close", onclick: () => $("#jd-clear").click() })));
    nodes.push(el("p", { class: "privacy", text: "Your description stays in this browser. The printout includes matched terms and examples." }));
    showResults(nodes, "jd");
  }
  function cardResult(x) {
    const c = x.card;
    const matches = [...new Set([...(x.required || []), ...(x.preferred || []), ...(x.other || [])])];
    return el("article", { class: "res evidence-card" },
      el("div", { class: "evidence-card-top" },
        el("div", {}, el("span", { class: "evidence-type", text: c.evidence === "employment" ? "Work experience" : c.evidence === "coursework" ? "Coursework" : "Project" }), el("h4", {}, link(c.id, c.title, []))),
        el("time", { class: "evidence-date", text: c.when })),
      matches.length ? el("div", { class: "evidence-matches" }, el("span", { class: "match-label", text: "Matching skills" }), ...matches.slice(0, 5).map(skill => el("span", { class: "skill-pill", text: skill })), matches.length > 5 ? el("span", { class: "skill-pill extra-pill", text: "+" + (matches.length - 5) + " more" }) : null) : null,
      el("p", { class: "evidence-description", text: (c.summary.match(/[^.!?]+[.!?]/) || [c.summary])[0].trim() }));
  }
  function conceptRow(x) {
    const label = x.cls === "supported" ? "Examples found" : x.cls === "listed" ? "Listed on resume" : "No documented example";
    const row = el("article", { class: "res " + (x.cls === "unverified" ? "gap" : x.cls === "listed" ? "listed" : "") });
    row.append(el("h4", {}, x.skill, " ", el("span", { class: "badge " + x.cls, text: label }), " ", el("span", { class: "note", text: ({ required: "Required", preferred: "Preferred", other: "Other mention" })[x.category] })), el("p", { class: "src", text: `${x.mentions} mention${x.mentions === 1 ? "" : "s"} in the text${x.cls === "supported" ? ` · ${x.detail.contexts} distinct context${x.detail.contexts === 1 ? "" : "s"}` : ""}` }));
    if (x.years) row.append(el("p", { class: "note", text: `Asks for ${x.years} years. ` + engine.durationNote(x.skill, x.years).text }));
    if (x.cls === "supported") {
      const tl = engine.skillTimeline(x.skill); row.append(el("p", { text: durationText(tl) }));
      const det = el("details", {}, el("summary", { text: "Timeline and sources" }), tlSvg(tl), el("p", { class: "note", text: "Solid bar: role window. Outlined bar: dated project window. Ring: dated project artifact. Undated work is listed below and adds no months." }),
        el("dl", { class: "facts" }, ...[["First documented window", tl.firstFmt || "None dated"], ["Latest dated evidence", tl.latestFmt || "None dated"], ["Associated role span", tl.employmentWindowMonths == null ? "Unknown" : tl.employmentWindowMonths + " elapsed months across role windows"], ["Distinct examples", String(tl.distinctExamples)]].map(([a, b]) => [el("dt", { text: a }), el("dd", { text: b })]).flat()),
        el("ul", {}, x.detail.results.map(r => el("li", {}, link(r.href.slice(1), r.title, [x.skill]), " · " + r.when))));
      row.append(det);
    } else if (x.cls === "listed") row.append(el("p", { text: (x.status === "listed" ? "Listed on resume, no dated example located." : "Earlier resume listing only.") + " Duration unknown." }), el("p", {}, el("a", { href: "#skills-listed", text: "See the tools section" })));
    else { row.append(el("p", { text: "No documented example found." })); if (x.related) row.append(el("div", { class: "related-box" }, el("strong", { text: "Related, not a substitute. " }), x.related.note + " ", x.related.cards.map((id, i) => [i ? ", " : "", el("a", { href: "#" + id, text: cardById[id].title })]))); }
    return row;
  }

  /* ---------- router: reveal, focus, highlight ---------- */
  function go(id, terms) { pendingHL = { terms: terms || [] }; if (location.hash === "#" + id) route(); else location.hash = "#" + id; }
  function route() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    if (!id) { showStudy(null); return; }
    const target = document.getElementById(id);
    if (target?.closest(".project")) showStudy(target.closest(".project"));
    else if (id === "projects" || id === "top") showStudy(null);
    if (target?.matches("details")) target.open = true;
    if (target?.matches(".mini")) target.querySelector("details")?.setAttribute("open", "");

    if (id === "match") { openMatch(false); return; }
    if (id === "results") { if (resultsSec.hidden) restoreResults(); return; }
    const t = document.getElementById(id); if (!t) return;
    if (t.closest("#arch-list") && t.hidden) { aq.value = ""; filterArchive(); }
    if (t.closest(".tech-only") && document.body.dataset.view === "quick") setView("technical");
    let p = t.parentElement; while (p) { if (p.tagName === "DETAILS") p.open = true; p = p.parentElement; }
    const head = t.querySelector(":scope > details > summary") && t.matches(".mini") ? t.querySelector("summary") : t.matches("h1,h2,h3,h4") ? t : $("h1,h2,h3,h4", t) || t;
    if (head.tagName !== "SUMMARY") head.setAttribute("tabindex", "-1"); (t.matches(".project") ? studies : t).scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }); head.focus({ preventScroll: true });
    if (pendingHL) { const terms = pendingHL.terms; pendingHL = null; setTimeout(() => flashIn(t, terms), reduced ? 0 : 350); }
  }
  window.addEventListener("hashchange", route);
  window.addEventListener("popstate", () => { if (location.hash === "#results") restoreResults(); });

  /* ---------- restore this tab's session (derived data only, never pasted text) ---------- */
  function restoreResults() {
    if (session.mode === "jd" && session.jd && session.jd.length) { state = { items: session.jd.map(i => ({ ...i, excerpt: "" })), setAside: [], review: [], skippedSections: [], instructionLike: 0 }; renderJD(); }
    else if (session.mode === "single" && session.q) { qIn.value = session.q; runSearch(session.q); }
  }
  $$("[data-lookup]").forEach(button => button.addEventListener("click", () => {
    qIn.value = button.dataset.lookup;
    closeSug();
    runSearch(qIn.value);
  }));
  const clock = $("#austin-clock");
  const local = new Intl.DateTimeFormat("en-US", {timeZone:"America/Chicago",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
  const updateClock = () => { clock.textContent = local.format(new Date()); };
  updateClock();
  setInterval(updateClock, 15000);
  const bar = $("#topbar");
  const scrollStyle = () => bar.classList.toggle("solid", scrollY > 26);
  scrollStyle(); addEventListener("scroll",scrollStyle,{passive:true});
  document.addEventListener("keydown",e=>{
    if(e.key === "Escape" && nav.classList.contains("open")){menuBtn.click();menuBtn.focus()}
  });
  document.addEventListener("click",e=>{
    if(nav.classList.contains("open") && !nav.contains(e.target) && !menuBtn.contains(e.target))menuBtn.click()
  });
  updateCount(); filterArchive();
  if (window.PortfolioCharts) window.PortfolioCharts.init();
  if (history.scrollRestoration) history.scrollRestoration = "auto";
  if (location.hash) setTimeout(route, 60);
  if (location.hash === "#results") restoreResults();
})();
