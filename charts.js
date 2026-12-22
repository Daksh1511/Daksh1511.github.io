/* Seven small interactive charts. All data comes from window.PORTFOLIO_DATA.chartData (copied from the case studies). */
(function () {
  "use strict";
  const D = window.PORTFOLIO_DATA, CD = D.chartData;
  const el = (tag, attrs, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v); } for (const kid of kids.flat()) { if (kid == null || kid === false) continue; e.append(kid.nodeType ? kid : document.createTextNode(String(kid))); } return e; };
  const seg = (label, options, value, onPick) => { const wrap = el("div", { class: "seg", role: "group", "aria-label": label }); options.forEach(([v, t]) => { const b = el("button", { type: "button", "aria-pressed": String(v === value), text: t }); b.addEventListener("click", () => { onPick(v); wrap.querySelectorAll("button").forEach((x, i) => x.setAttribute("aria-pressed", String(options[i][0] === v))); }); wrap.append(b); }); return wrap; };
  const slot = id => document.querySelector(`[data-chart="${id}"] [data-slot]`);
  const svg = (w, h, inner, label) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${inner}</svg>`;
  const f = (n, d = 2) => Number(n).toFixed(d);
  const money = (n, d = 2) => "$" + Number(n).toFixed(d);
  const live = () => el("p", { class: "readout-live note", "aria-live": "polite" });

  /* 1 airport */
  function airport() {
    const s = slot("airport-congestion-forecasting"); if (!s) return; const a = CD["airport-congestion-forecasting"];
    const diffs = [0, 1, 2].map(i => a.AP_by_horizon.transformer_network[i] - a.AP_by_horizon.transformer_local[i]);
    const slots = ["19:00–20:00", "20:00–21:00", "21:00–22:00"]; let hz = 0;
    const out = el("div"); const readout = el("div", { class: "readout", "aria-live": "polite" }); const fig = el("div");
    const X = v => 70 + (v + 0.001) / 0.002 * 520;
    function draw() {
      let g = "";
      [-0.001, -0.0005, 0, 0.0005, 0.001].forEach(t => { g += `<line class="${t === 0 ? "ax" : "gridl"}" x1="${X(t)}" x2="${X(t)}" y1="20" y2="150"/><text class="txt m" x="${X(t)}" y="170" text-anchor="middle">${t > 0 ? "+" : t < 0 ? "−" : ""}${Math.abs(t)}</text>`; });
      diffs.forEach((d, i) => { const y = 45 + i * 40, on = i === hz; g += `<text class="txt ${on ? "b" : "m"}" x="8" y="${y + 4}">+${i + 1}h</text><path d="M${X(d)} ${y - (on ? 11 : 8)} l${on ? 11 : 8} ${on ? 11 : 8} l-${on ? 11 : 8} ${on ? 11 : 8} l-${on ? 11 : 8} -${on ? 11 : 8}z" fill="${on ? "var(--orange)" : "#fff"}" stroke="${on ? "var(--orange)" : "var(--ink)"}" stroke-width="2"/><text class="txt ${on ? "b" : "m"}" x="${Math.abs(d) < 0.00015 ? X(d) + 18 : X(d)}" y="${Math.abs(d) < 0.00015 ? y + 4 : y - 15}" text-anchor="${Math.abs(d) < 0.00015 ? "start" : "middle"}">${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(5)}</text>`; });
      g += `<text class="txt m" x="330" y="195" text-anchor="middle">Network minus local transformer, in average precision (magnified axis, zero in the center)</text>`;
      const w = a.network_wins_out_of_30[hz]; let marks = "";
      for (let i = 0; i < 30; i++) marks += i < w ? `<circle cx="${78 + i * 17.4}" cy="244" r="6.5" fill="var(--orange)"/>` : `<rect x="${72 + i * 17.4}" y="238" width="12" height="12" fill="none" stroke="var(--ink)" stroke-width="1.5"/>`;
      g += marks + `<text class="txt b" x="70" y="226">${w} of 30 airports improved at +${hz + 1}h</text><text class="txt m" x="70" y="272">Filled circle: network beat local. Open square: it did not. Marks are anonymous.</text>`;
      fig.innerHTML = svg(640, 285, g, `Network minus local transformer average precision at +1h, +2h and +3h: ${diffs.map(d => d.toFixed(5)).join(", ")}. Selected horizon +${hz + 1}h, ${w} of 30 airports improved.`);
      const n = a.common_test_targets[hz], loc = a.AP_by_horizon.transformer_local[hz], net = a.AP_by_horizon.transformer_network[hz], d = diffs[hz];
      readout.replaceChildren(...[["Target slot", slots[hz] + " UTC"], ["Common test hours", n.toLocaleString("en-US")], ["Local transformer AP", f(loc, 6)], ["Network transformer AP", f(net, 6)], ["Network − local", (d >= 0 ? "+" : "−") + Math.abs(d).toFixed(5)]].map(([l, v]) => el("div", {}, el("span", { text: l }), el("b", { text: v }))));
      note.textContent = hz === 0 ? "At +1h the network model is slightly ahead and wins at 25 of 30 airports, yet the pooled gain is 0.00052." : hz === 1 ? "At +2h the pooled difference is slightly negative. Airports still lean network, 21 of 30." : "At +3h the network model’s pooled AP is below the local model’s, and it wins at 18 of 30 airports.";
    }
    const note = el("p", { class: "note", "aria-live": "polite" });
    out.append(el("div", { class: "chart-ui" }, el("span", { class: "txt b", text: "Forecast horizon" }), seg("Forecast horizon", [[0, "+1h"], [1, "+2h"], [2, "+3h"]], 0, v => { hz = v; draw(); }), el("button", { type: "button", class: "btn small", text: "Reset to +1h", onclick: () => { hz = 0; draw(); out.querySelectorAll(".seg button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === 0))); } })), readout, fig, note);
    s.replaceChildren(out); draw();
  }

  /* 2 austin */
  function austin() {
    const s = slot("austin-host-compass"); if (!s) return; const a = CD["austin-host-compass"]; const keys = Object.keys(a.validationMAE_by_regression_percent); const vals = keys.map(k => a.validationMAE_by_regression_percent[k]); const min = Math.min(...vals); const SEL = 8; let i = SEL;
    const readout = el("div", { class: "readout", "aria-live": "polite" }), fig = el("div"), note = el("p", { class: "note", "aria-live": "polite" });
    const range = el("input", { type: "range", min: 0, max: 10, step: 1, value: SEL, id: "blend-range", "aria-valuetext": "80% regression, 20% peers" });
    const X = p => 60 + p / 100 * 540, Y = v => 200 - (v - 90) / 17 * 170;
    function draw() {
      let g = ""; [90, 95, 100, 105].forEach(t => g += `<line class="gridl" x1="60" x2="600" y1="${Y(t)}" y2="${Y(t)}"/><text class="txt m" x="52" y="${Y(t) + 4}" text-anchor="end">$${t}</text>`);
      g += `<line class="gridl" stroke-dasharray="4 4" x1="60" x2="600" y1="${Y(min)}" y2="${Y(min)}" style="stroke:var(--teal)"/>`;
      g += `<polyline fill="none" stroke="var(--ink)" stroke-width="2" points="${keys.map((k, j) => X(+k) + "," + Y(vals[j])).join(" ")}"/>`;
      keys.forEach((k, j) => g += `<circle cx="${X(+k)}" cy="${Y(vals[j])}" r="${j === i ? 9 : 4.5}" fill="${j === i ? "var(--orange)" : "#fff"}" stroke="${j === i ? "var(--orange)" : "var(--ink)"}" stroke-width="2"/>${j % 2 === 0 ? `<text class="txt m" x="${X(+k)}" y="224" text-anchor="middle">${k}%</text>` : ""}`);
      g += `<text class="txt m" x="330" y="244" text-anchor="middle">Regression share of the blend. Left: peers only. Right: regression only.</text>`;
      // fixed test bars
      const t = a.fixed_test_MAE_USD, rows = [["Hybrid (80/20)", t.hybrid_mae, "b2"], ["Ridge only", t.regression_only_mae, "b1"], ["Peers only", t.peer_only_mae, "b3"], ["Room-type median", t.room_type_baseline_mae, "b4"]];
      g += `<text class="txt b" x="60" y="282">Held-out test error, 2,056 unseen listings (fixed)</text>`;
      rows.forEach(([l, v, c], r) => g += `<text class="txt" x="190" y="${308 + r * 28}" text-anchor="end">${l}</text><rect class="${c}" x="198" y="${294 + r * 28}" width="${v / 170 * 380}" height="18" rx="2"/><text class="txt b" x="${204 + v / 170 * 380}" y="${308 + r * 28}">${money(v)}</text>`);
      fig.innerHTML = svg(640, 420, g, `Validation error by blend, from ${money(vals[0], 4)} with peers only to ${money(min, 4)} at 80% regression and ${money(vals[10], 4)} with regression only. Selected ${keys[i]}% regression. Final test error is fixed at $90.12.`);
      const p = +keys[i];
      readout.replaceChildren(...[["Regression share", p + "%"], ["Peer share", (100 - p) + "%"], ["Validation MAE", money(vals[i], 4)], ["Above the minimum by", money(vals[i] - min, 4)], ["Test MAE (fixed)", "$90.12"]].map(([l, v]) => el("div", {}, el("span", { text: l }), el("b", { text: v }))));
      note.textContent = p <= 30 ? "Leaning on nearby homes: easy to explain, but noisy where few comparables exist." : p >= 90 ? "Leaning on a citywide relationship: stable, but blind to what makes a block different." : "A mix: the citywide estimate sets the level and nearby homes adjust it.";
      range.setAttribute("aria-valuetext", `${p}% regression, ${100 - p}% peers, validation error ${money(vals[i], 4)}`); range.value = i;
    }
    range.addEventListener("input", () => { i = +range.value; draw(); });
    const set = v => () => { i = v; draw(); };
    s.replaceChildren(el("div", {}, el("label", { for: "blend-range", class: "txt b", text: "How much weight should the neighbors get? (steps of 10 points)" }), range, el("div", { class: "chart-ui" }, el("button", { type: "button", class: "btn small", text: "Peers only", onclick: set(0) }), el("button", { type: "button", class: "btn small", text: "Regression only", onclick: set(10) }), el("button", { type: "button", class: "btn small", text: "Return to selected blend", onclick: set(SEL) })), readout, fig, note)); draw();
  }

  /* 3 texas */
  function texas() {
    const s = slot("texas-rentals-snowflake"); if (!s) return;
    const steps = [{ n: "Source", k: 18259, c: 505, t: "The source file has 18,259 distinct observation keys and 505 cities." }, { n: "Load five", k: 18264, c: 506, t: "Five illustrative records pass validation and are committed together: five new keys and one new city. No new bedroom category." }, { n: "Replay", k: 18264, c: 506, t: "The same batch again. Existing IDs with unchanged payloads are skipped, so zero rows are inserted." }, { n: "Conflict", k: 18264, c: 506, t: "A reused ID arrives with a different city. The load is rejected and nothing is written, not even a partial update." }, { n: "Reset", k: 18259, c: 505, t: "Reset restores the starting counts." }];
    let i = 1; const readout = el("div", { class: "readout", "aria-live": "polite" }), fig = el("div"), note = el("p", { class: "note", "aria-live": "polite" });
    function draw() {
      const X = j => 70 + j * 125, Y = k => 190 - (k - 18257) / 9 * 150; let g = `<text class="txt m" x="8" y="${Y(18259) + 4}">18,259</text><text class="txt m" x="8" y="${Y(18264) + 4}">18,264</text><line class="gridl" x1="64" x2="600" y1="${Y(18259)}" y2="${Y(18259)}"/><line class="gridl" x1="64" x2="600" y1="${Y(18264)}" y2="${Y(18264)}"/>`;
      g += `<polyline fill="none" stroke="var(--ink)" stroke-width="2" points="${steps.map((st, j) => X(j) + "," + Y(st.k)).join(" ")}"/>`;
      steps.forEach((st, j) => g += `<circle cx="${X(j)}" cy="${Y(st.k)}" r="${j === i ? 10 : 6}" fill="${j === i ? "var(--orange)" : "#fff"}" stroke="${j === i ? "var(--orange)" : "var(--ink)"}" stroke-width="2"/><text class="txt ${j === i ? "b" : "m"}" x="${X(j)}" y="222" text-anchor="middle">${st.n}</text>`);
      g += `<text class="txt m" x="330" y="248" text-anchor="middle">Distinct observation keys (axis zoomed to show a five-row change)</text>`;
      fig.innerHTML = svg(640, 262, g, `Distinct observation keys: ${steps.map(x => x.n + " " + x.k).join(", ")}. Selected: ${steps[i].n}.`);
      readout.replaceChildren(...[["Distinct keys", steps[i].k.toLocaleString("en-US")], ["Cities", String(steps[i].c)], ["Rows inserted", i === 1 ? "5" : i === 0 || i === 4 ? "–" : "0"]].map(([l, v]) => el("div", {}, el("span", { text: l }), el("b", { text: v }))));
      note.textContent = steps[i].t;
    }
    s.replaceChildren(el("div", {}, el("div", { class: "chart-ui" }, el("span", { class: "txt b", text: "Step" }), seg("Replay step", steps.map((x, j) => [j, x.n]), i, v => { i = v; draw(); }), el("span", { class: "tag tag-scope", text: "Local replay · illustrative records" })), readout, fig, note)); draw();
  }

  /* 4 tastematch */
  function tastematch() {
    const s = slot("tastematch"); if (!s) return; const rows = CD.tastematch.older_sample_7500; const names = { tfidf: "TF-IDF", semantic: "Semantic", full: "Full system" }; let p = "P95";
    const fig = el("div"), note = el("p", { class: "note", "aria-live": "polite" });
    function draw() {
      const vals = rows.map(r => r.latency_ms[p]), max = Math.max(...vals); let g = "";
      rows.forEach((r, j) => g += `<text class="txt" x="110" y="${46 + j * 52}" text-anchor="end">${names[r.method]}</text><rect class="${["b4", "b3", "b1"][j]}" x="120" y="${28 + j * 52}" width="${vals[j] / max * 400}" height="28" rx="2"/><text class="txt b" x="${126 + vals[j] / max * 400}" y="${46 + j * 52}">${f(vals[j])} ms</text>`);
      g += `<text class="txt m" x="120" y="196">Older 7,500-recipe experiment · 60 held-out synthetic requests · nearest-rank ${p}</text>`;
      fig.innerHTML = svg(640, 210, g, `${p} latency in milliseconds: ${rows.map((r, j) => names[r.method] + " " + f(vals[j])).join(", ")}.`);
      note.textContent = `Each method returned 255 items and 6 of 60 requests came back empty (a 10% response rate, not an error rate). Lowest ${p}: ${names[rows[vals.indexOf(Math.min(...vals))].method]}.`;
    }
    s.replaceChildren(el("div", {}, el("div", { class: "chart-ui" }, el("span", { class: "txt b", text: "Percentile" }), seg("Latency percentile", [["P50", "Median (P50)"], ["P95", "P95"], ["P99", "P99"]], p, v => { p = v; draw(); })), fig, note)); draw();
  }

  /* 5 automotive */
  function automotive() {
    const s = slot("automotive-brand-analysis"); if (!s) return; const t = CD["automotive-brand-analysis"].token_counts_before_after; let mode = 0; const fig = el("div"), note = el("p", { class: "note", "aria-live": "polite" });
    const demo = el("p", { class: "note" });
    demo.append(el("strong", { text: "Synthetic example (not real forum text): " }), "“Originally posted by buyer: Kia Kia. I’d still pick the Audi.” The writer never mentions Kia, but the repeated quote prefix carries the token, so a literal count still finds it. Real mentions remain in the cleaned counts.");
    function draw() {
      let g = ""; [0, 600, 1200, 1800].forEach(v => g += `<line class="gridl" x1="${110 + v / 1800 * 440}" x2="${110 + v / 1800 * 440}" y1="10" y2="130"/><text class="txt m" x="${110 + v / 1800 * 440}" y="150" text-anchor="middle">${v.toLocaleString("en-US")}</text>`);
      Object.entries(t).forEach(([b, [bef, aft]], j) => { const v = mode ? aft : bef; g += `<text class="txt b" x="100" y="${52 + j * 56}" text-anchor="end">${b}</text><rect class="${mode ? "b2" : "b4"}" x="110" y="${30 + j * 56}" width="${Math.max(2, v / 1800 * 440)}" height="34" rx="2"/><text class="txt b" x="${118 + v / 1800 * 440}" y="${52 + j * 56}">${v.toLocaleString("en-US")} posts${mode ? " (−" + f((1 - aft / bef) * 100) + "%)" : ""}</text>`; });
      g += `<text class="txt m" x="330" y="172" text-anchor="middle">Posts containing the brand name · common 0–1,800 scale · 5,986 retained posts</text>`;
      fig.innerHTML = svg(660, 184, g, `Posts naming Kia and Hyundai. Original text: Kia ${t.Kia[0]}, Hyundai ${t.Hyundai[0]}. Quote artifact removed: Kia ${t.Kia[1]}, Hyundai ${t.Hyundai[1]}.`);
      note.textContent = mode ? "After repair, Kia reach is 27 posts and Hyundai 157. This is a different measure from distinct-post brand reach, where BMW leads with 2,409 posts." : "Counting literal tokens in the original text makes Kia and Hyundai look like two of the biggest topics.";
    }
    s.replaceChildren(el("div", {}, el("div", { class: "chart-ui" }, seg("Text version", [[0, "Original text"], [1, "Quote artifact removed"]], 0, v => { mode = v; draw(); })), fig, note, demo)); draw();
  }

  /* 6 steam */
  function steam() {
    const s = slot("steam-review-recommender"); if (!s) return; const tt = CD["steam-review-recommender"].top_three;
    const M = { C_bag_of_words: "C · Bag of words", D_pretrained_vectors: "D · Pretrained vectors", E_custom_word2vec: "E · Custom Word2Vec", F_structured_intent: "F · Structured intent" }; const SYM = ["●", "■", "▲", "◆", "★"];
    let L = "E_custom_word2vec", R = "F_structured_intent", depth = 3; const body = el("div"), note = el("p", { class: "note", "aria-live": "polite" });
    const mkSel = (id, label, get, set) => { const sel = el("select", { id, "aria-label": label }); Object.entries(M).forEach(([k, v]) => sel.append(el("option", { value: k, text: v }))); sel.value = get(); sel.addEventListener("change", () => { set(sel.value); draw(); }); return sel; };
    function draw() {
      const a = tt[L].slice(0, depth), b = tt[R].slice(0, depth); const shared = a.filter(x => b.includes(x)); const uni = [...new Set([...a, ...b])]; const jac = uni.length ? shared.length / uni.length * 100 : 0;
      const lane = (arr, other, name) => el("div", {}, el("h5", { class: "txt b", text: name }), el("ol", { style: "list-style:none;padding:0;margin:0" }, arr.map((g, j) => { const k = other.indexOf(g), sh = k >= 0; const tag = sh ? (k === j ? "Held place" : "Changed rank") : `Entered top ${["one", "two", "three"][depth - 1]}`; return el("li", { style: `border:2px ${sh ? "solid var(--teal)" : "dashed var(--rule)"};border-radius:8px;padding:8px 10px;margin-bottom:8px;max-width:none;background:#fff` }, el("span", { style: "font:700 .75rem var(--mono);color:var(--muted)", text: `#${j + 1} ` }), sh ? el("span", { "aria-hidden": "true", style: "color:var(--orange);font-weight:700", text: SYM[shared.indexOf(g)] + " " }) : null, el("strong", { text: g }), el("br"), el("span", { class: "note", text: tag + (sh ? ` (also #${k + 1} in the other list)` : "") })); })));
      const grid = el("div", { style: "display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px" }, lane(a, b, M[L]), lane(b, a, M[R]));
      const stats = el("div", { class: "readout" }, ...[["Games in common", String(shared.length)], ["Distinct games (union)", String(uni.length)], ["Jaccard overlap", f(jac) .replace(/\.00$/, "") + "%"], ["Shared per slot", `${shared.length} of ${depth}`]].map(([l, v]) => el("div", {}, el("span", { text: l }), el("b", { text: v }))));
      body.replaceChildren(grid, stats);
      note.textContent = "Jaccard overlap = shared titles ÷ distinct titles. The alternative “shared per slot” divides by the depth instead." + (L === "E_custom_word2vec" && R === "F_structured_intent" ? " In the saved comparison, House Flipper moved from rank 4 to 2 and Tomb Raider Game of the Year from 13 to 3 between these two methods." : "") + " Scores from different methods use different scales and are never compared.";
    }
    s.replaceChildren(el("div", {}, el("div", { class: "chart-ui" }, el("label", { for: "st-l", class: "txt b", text: "Left" }), mkSel("st-l", "Left method", () => L, v => L = v), el("label", { for: "st-r", class: "txt b", text: "Right" }), mkSel("st-r", "Right method", () => R, v => R = v), seg("Comparison depth", [[1, "Top 1"], [2, "Top 2"], [3, "Top 3"]], depth, v => { depth = v; draw(); })), el("p", { class: "note", text: "Fixed request: a rich world, a strong story, exploration and demanding combat, avoiding grinding and repetition." }), body, note)); draw();
  }

  /* 7 rushhour */
  function rushhour() {
    const s = slot("rushhour"); if (!s) return; const months = ["October", "November", "December", "January"]; const st = months.map(() => [0, 0]);
    const out = el("div"), ro = el("div", { class: "readout", "aria-live": "polite" }), note = el("p", { class: "note", "aria-live": "polite" }); const rows = el("div");
    function draw() {
      let idx = 0, help = 0; st.forEach(([p, r]) => { idx = idx * 4 + p * 2 + r; help += r === 0 ? 1 : 0; });
      const ending = help === 0 ? "A place for everyone" : help === 4 ? "A habit of helping" : "Learning when to step in";
      ro.replaceChildren(...[["Fixture path", `#${idx + 1} of 256`], ["Helping responses", `${help} of 4`], ["Ending category", ending], ["Service-goal badge", help >= 2 ? "Earned (2 or more)" : "Not earned"]].map(([l, v]) => el("div", {}, el("span", { text: l }), el("b", { text: v }))));
      note.textContent = "Authored fixture paths from the scripted Swift suite: four combinations a month over four months, 4 × 4 × 4 × 4 = 256. This is a diagram of the test space, not the native game.";
    }
    months.forEach((m, i) => { rows.append(el("div", { class: "chart-ui" }, el("strong", { class: "txt", style: "min-width:6.5em", text: m }), seg(m + " plan", [[0, "Practice pickup"], [1, "Keep clear stations"]], 0, v => { st[i][0] = v; draw(); }), seg(m + " response to Sam", [[0, "Help with pickup"], [1, "Protect dining"]], 0, v => { st[i][1] = v; draw(); }))); });
    out.append(rows, ro, note); s.replaceChildren(out); draw();
  }


  /* 8 automotive brand-pair matrix */
  function matrix() {
    const host = document.querySelector("[data-matrix] [data-slot]"); if (!host) return;
    const a = CD["automotive-brand-analysis"], B = a.row_and_column_order, M = a.joint_post_counts_diagonal_is_brand_reach, N = a.retained_posts;
    const ab = { "BMW": "BMW", "Acura": "ACU", "Lexus": "LEX", "Toyota": "TOY", "Audi": "AUD", "Cadillac": "CAD", "Honda": "HON", "Infiniti": "INF", "Mercedes-Benz": "MBZ", "Volvo": "VOL" };
    const exp = (i, j) => M[i][i] * M[j][j] / N, lift = (i, j) => M[i][j] / exp(i, j);
    const lifts = []; for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) lifts.push(lift(i, j));
    const lo = Math.min(...lifts), hi = Math.max(...lifts), mx = Math.max(...[].concat(...M.map((r, i) => r.filter((_, j) => j !== i))));
    let mode = "joint", A = B.indexOf("Mercedes-Benz"), Z = B.indexOf("Volvo");
    const selA = el("select", { id: "mx-a", "aria-label": "First brand" }), selB = el("select", { id: "mx-b", "aria-label": "Second brand" });
    const fill = (s, v) => { s.replaceChildren(...B.map((n, k) => el("option", { value: k, text: n }))); s.value = v; };
    const grid = el("div", { class: "mxwrap", role: "group", "aria-label": "Brand co-mention matrix. Arrow keys move between cells." }), detail = el("div", { class: "readout", "aria-live": "polite" }), interp = el("p", { class: "note", "aria-live": "polite" });
    const legend = el("p", { class: "note" });
    function syncOptions() { [...selA.options].forEach(o => o.disabled = +o.value === Z); [...selB.options].forEach(o => o.disabled = +o.value === A); selA.value = A; selB.value = Z; }
    function draw() {
      const t = el("table", { class: "mx" }); const head = el("tr", {}, el("td")); B.forEach(n => head.append(el("th", { scope: "col", title: n, text: ab[n] }))); t.append(head);
      B.forEach((rn, i) => { const tr = el("tr", {}, el("th", { scope: "row", title: rn, text: ab[rn] })); B.forEach((cn, j) => {
        if (i === j) { tr.append(el("td", { class: "diag", title: `${rn} reach: ${M[i][i].toLocaleString("en-US")} posts. Reach only, not a pair.`, text: M[i][i].toLocaleString("en-US") })); return; }
        const v = mode === "joint" ? M[i][j] : lift(i, j), norm = mode === "joint" ? v / mx : (v - lo) / (hi - lo), sel = (i === A && j === Z) || (i === Z && j === A);
        const btn = el("button", { type: "button", "data-i": i, "data-j": j, tabindex: sel ? 0 : -1, "aria-pressed": String(sel), "aria-label": `${rn} and ${cn}: ${M[i][j]} joint posts, lift ${lift(i, j).toFixed(2)}`, style: `background:rgba(0,101,88,${(0.08 + norm * 0.85).toFixed(2)});color:${norm > 0.5 ? "#fff" : "var(--ink)"}`, text: mode === "joint" ? String(M[i][j]) : lift(i, j).toFixed(2) });
        tr.append(el("td", {}, btn)); }); t.append(tr); });
      grid.replaceChildren(t);
      const o = M[A][Z], e = exp(A, Z), l = o / e;
      detail.replaceChildren(...[["Joint posts (observed)", o.toLocaleString("en-US")], ["Expected if independent", `${M[A][A].toLocaleString("en-US")} × ${M[Z][Z].toLocaleString("en-US")} ÷ ${N.toLocaleString("en-US")} = ${e.toFixed(2)}`], ["Lift", l.toFixed(2)], ["Reach, each brand", `${M[A][A].toLocaleString("en-US")} and ${M[Z][Z].toLocaleString("en-US")} posts`]].map(([k, v]) => el("div", {}, el("span", { text: k }), el("b", { text: v }))));
      interp.textContent = `${B[A]} and ${B[Z]} appear together in ${o} posts, about ${l.toFixed(2)} times what independence would predict (${e.toFixed(2)}). Reach and association are different measures: ` + (A === 0 && Z === 1 || A === 1 && Z === 0 ? "BMW and Acura share 575 posts, the most of any pair, yet both are mentioned so often that the lift is modest." : "a pair can be rare in count and still be strongly linked.") + " All 45 pairs have lift above one, which is plausible in a comparison forum.";
      legend.textContent = mode === "joint" ? `Shading: joint posts, from 0 to ${mx}. Diagonal cells show reach only.` : `Shading: lift, from ${lo.toFixed(2)} to ${hi.toFixed(2)}. Diagonal cells show reach only.`;
      syncOptions();
    }
    grid.addEventListener("click", e => { const b = e.target.closest("button[data-i]"); if (!b) return; A = +b.dataset.i; Z = +b.dataset.j; draw(); grid.querySelector('button[aria-pressed="true"]').focus(); });
    grid.addEventListener("keydown", e => { const b = e.target.closest("button[data-i]"); if (!b) return; const d = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key]; if (!d) return; e.preventDefault(); let i = +b.dataset.i, j = +b.dataset.j; do { i += d[0]; j += d[1]; } while (i >= 0 && i < 10 && j >= 0 && j < 10 && i === j); const n = grid.querySelector(`button[data-i="${i}"][data-j="${j}"]`); if (n) { n.focus(); } });
    selA.addEventListener("change", () => { A = +selA.value; draw(); }); selB.addEventListener("change", () => { Z = +selB.value; draw(); });
    fill(selA, A); fill(selB, Z);
    host.replaceChildren(el("div", { class: "chart-ui" }, el("label", { for: "mx-a", class: "txt b", text: "Brand" }), selA, el("label", { for: "mx-b", class: "txt b", text: "and" }), selB, seg("Matrix mode", [["joint", "Joint posts"], ["lift", "Lift"]], mode, v => { mode = v; draw(); })), detail, interp, grid, legend); draw();
  }

  window.PortfolioCharts = { init() { [airport, austin, texas, tastematch, automotive, matrix, steam, rushhour].forEach(fn => { try { fn(); } catch (e) { console.error(fn.name, e); } }); } };
})();
