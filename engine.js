/* Portfolio search engine. Dependency-free, UMD (browser global PortfolioEngine / Node require).
   Layer 1  scan/match      literal dictionary recognition (same rules as the supplied reference matcher)
   Layer 2  analyzeJD       sections, clauses, required/preferred, negation, OR groups, years, review items
   Layer 3  evaluate        concepts, statuses, evidence ordering, role-window arithmetic
   Layer 4  search          single-query search (titles, phrases, skills, measures, local full text)
   Pasted text is only ever treated as data. Nothing here writes to the DOM, storage or network. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PortfolioEngine = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const norm = x => x.normalize("NFKC").replace(/[‐‑‒–—−]/gu, "-").replace(/[ \t]+/g, " ").trim();
  const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const monthIndex = date => { const [y, m] = date.split("-").map(Number); return y * 12 + m - 1; };

  function unionMonths(intervals) {
    const xs = intervals.map(pair => pair.map(monthIndex)).sort((a, b) => a[0] - b[0]);
    let total = 0, end = -Infinity;
    for (const [a, b] of xs) {
      if (!Number.isInteger(a) || !Number.isInteger(b) || b < a) throw Error("Invalid range");
      total += Math.max(0, b - Math.max(end, a)); end = Math.max(b, end);
    }
    return total;
  }

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmtMonth = ym => { const [y, m] = ym.split("-").map(Number); return MONTHS[m - 1] + " " + y; };

  /* ---------- Layer 1: literal recognition ---------- */
  function excluded(skill, m, left, right) {
    if (skill === "C" && /D\.\s*$/i.test(left)) return true;
    if (skill === "R" && /^[- ]squared/i.test(right)) return true;
    if (skill === "R" && (m[0] === "r" || /^\s*(?:&|and)\s*D\b/i.test(right))) return true;
    if (skill === "C" && (/^\s*(?:#|-suite|-level|\+\+)/i.test(right) || m[0] === "c")) return true;
    if (skill === "Attention" && /^\s+to\b/i.test(right)) return true;
    if (skill === "Routing" && /(?:lead|MQL|sales|ticket)\s*$/i.test(left)) return true;
    if (skill === "Data pipelines" && /(?:sales|lead)\s*$/i.test(left)) return true;
    if (skill === "Information retrieval" && /^[- ]augmented/i.test(right)) return true;
    if (skill === "JavaScript" && /^Core/i.test(right)) return true;
    if (skill === "Regression" && /^\s+test/i.test(right)) return true;
    if (skill === "Testing" && /(?:A[\/-]?B|hypothesis|split|unit|integration|regression|user)\s*$/i.test(left)) return true;
    if (skill === "Bootstrap" && /^\s+(?:CSS|framework)/i.test(right)) return true;
    if (skill === "AWS" && /^\s+Lambda/i.test(right)) return true;
    if (skill === "Information retrieval" && /^\s+evaluation/i.test(right)) return true;
    return false;
  }

  function createEngine(data, copy) {
    copy = copy || {};
    const cardIndex = new Map(data.cards.map(c => [c.id, c]));
    const patterns = Object.entries(data.skills).map(([skill, v]) => {
      const terms = [...new Set([skill, ...v.aliases])].sort((a, b) => b.length - a.length);
      const regex = new RegExp("(?<![\\p{L}\\p{N}_])(?:" + terms.map(t => escapeRe(norm(t)).replace(/ /g, "[ \\t\\n]+")).join("|") + ")(?![\\p{L}\\p{N}_+])", "giu");
      return { skill, v, regex };
    });
    const lowerNames = new Map();
    for (const [skill, v] of Object.entries(data.skills)) {
      lowerNames.set(norm(skill).toLowerCase(), skill);
      for (const a of v.aliases) lowerNames.set(norm(a).toLowerCase(), skill);
    }

    /** every accepted mention with its position in the normalized text */
    function scan(txt) {
      const out = [];
      for (const { skill, regex } of patterns) {
        regex.lastIndex = 0;
        for (const m of txt.matchAll(regex)) {
          const left = txt.slice(0, m.index), right = txt.slice(m.index + m[0].length);
          if (excluded(skill, m, left, right)) continue;
          out.push({ skill, index: m.index, end: m.index + m[0].length, text: m[0] });
        }
      }
      return out.sort((a, b) => a.index - b.index || b.end - a.end);
    }

    /** evidence detail for one concept; identical numbers to the reference matcher */
    function detail(skill, phrases) {
      const v = data.skills[skill];
      const cards = v.cards.map(id => cardIndex.get(id));
      const windows = cards.filter(c => c.interval).sort((a, b) => a.interval[0].localeCompare(b.interval[0]));
      const roles = windows.filter(c => c.evidence === "employment");
      const artifactMonths = [...new Set(cards.flatMap(c => c.artifactMonths || []))].sort();
      const groups = new Set(cards.map(c => c.group || c.id));
      return {
        skill, status: v.status, mentions: phrases.length, terms: [...new Set(phrases)], contexts: groups.size,
        earliestDatedWindow: windows[0]?.interval[0] ?? null,
        latestDatedWindow: windows.map(c => c.interval[1]).sort().at(-1) ?? null,
        employmentWindowMonths: roles.length ? unionMonths(roles.map(c => c.interval)) : null,
        artifactMonths, activeSkillMonths: null,
        results: cards.map(c => ({ title: c.title, href: c.href, when: c.when, source: c.source, evidence: c.evidence, inspect: c.inspect || c.url || null }))
      };
    }

    function match(input) {
      if (typeof input !== "string" || input.length > 30000) throw new RangeError("Paste up to 30,000 characters.");
      const txt = norm(input);
      const by = new Map();
      for (const m of scan(txt)) { if (!by.has(m.skill)) by.set(m.skill, []); by.get(m.skill).push(m.text); }
      const hits = [];
      for (const { skill } of patterns) if (by.has(skill)) hits.push(detail(skill, by.get(skill)));
      const tally = s => hits.filter(x => x.status === s).length;
      return { recognized: hits.length, supported: tally("supported"), listed: tally("listed") + tally("older listing"), unverified: tally("unverified"), hits };
    }

    /* ---------- Layer 2: job description analysis ---------- */
    const HEAD_EXCLUDE = /^(?:benefits?(?: and perks)?|perks(?: and benefits)?|compensation(?: and benefits)?|salary(?: range)?|pay(?: range| transparency)?|total rewards|equal opportunity(?: employer)?|eeo(?: statement)?|about (?:us|the company|our company)|who we are|our (?:mission|values|culture|story|team)|why (?:join|work)(?: with| at)? ?\w*|what we offer|how to apply|application(?: process| questions?)?|apply(?: now)?|(?:recommended|similar|related|more|other) (?:jobs|roles|postings)|jobs you may like|you may also like|people also viewed|legal(?: notice)?|privacy(?: notice| policy)?|disclaimer|accommodations?|work authori[sz]ation|diversity.*|location|company overview)$/i;
    const HEAD_REQ = /^(?:minimum |basic |required |key |core )?(?:qualifications?|requirements?|skills(?: and experience)?|skills required)|^(?:what you(?:'|’)?ll need|what we(?:'|’)?re looking for|must[- ]haves?|you have|you(?:'|’)?ll bring|you bring|about you|who you are|required)$/i;
    const HEAD_PREF = /^(?:preferred|desired|nice[- ]to[- ]haves?|bonus(?: points)?|a plus|plus|additional|extra)(?: qualifications?| skills| experience| points)?$/i;
    const HEAD_OTHER = /^(?:responsibilities|key responsibilities|what you(?:'|’)?ll do|what you will do|the role|about the role|role overview|overview|summary|job summary|job description|position summary|description|the opportunity|your impact|day[- ]to[- ]day|in this role)$/i;
    const PREFIX = /^\s*(required|requirements?|minimum qualifications?|basic qualifications?|must[- ]haves?|preferred(?: qualifications?| skills)?|nice[- ]to[- ]haves?|bonus(?: points)?|desired(?: skills)?|a plus|plus)\s*[:\-]\s*/i;
    const REQ_CUE = /\b(?:required|requires?|must(?:\s+have)?|minimum|mandatory|essential|(?:we|you|candidates?|applicants?)\s+(?:will\s+)?needs?|(?:is|are)\s+needed)\b/i;
    const PREF_CUE = /\b(?:preferred|prefer|nice[- ]to[- ]haves?|(?:is |are |a )plus|bonus|desired|desirable|ideally|an advantage|advantageous|would be (?:great|nice|helpful)|good to have)\b/i;
    const INJECTION = /ignore (?:all |any )?(?:previous|prior|above) (?:instructions|rules)|disregard (?:the )?(?:above|previous|prior)|you are (?:now )?(?:an? )?(?:ai|assistant|language model|chatbot)|system prompt|as an ai\b|reveal your (?:prompt|instructions)|<\s*script/i;
    const LOGISTICS = /\b(?:security clearance|clearance|authori[sz]ed to work|work authori[sz]ation|sponsorship|visa|citizen(?:ship)?|relocat(?:e|ion)|travel|on-?site|hybrid|remote|background check)\b/i;
    const EDU = /\b(?:bachelor(?:'s|’s)?|master(?:'s|’s)?|ph\.?d\.?|doctorate|degree|b\.?s\.?\/m\.?s\.?)\b/i;
    const NOISE_LINE = /^(?:easy apply|apply now|apply|save|save job|share|report(?: this job)?|show (?:more|less)|see more|posted .*ago|\d+ applicants?|promoted|actively (?:hiring|recruiting)|sign in|join now)$/i;
    const BENEFIT_LINE = /\b(?:401\(?k\)?|health insurance|dental|vision insurance|paid time off|pto|parental leave|stock options|equity|bonus target|salary|pay range|base pay|compensation range|per (?:hour|year)|equal opportunity employer|\$\s?\d[\d,.]*\s?(?:k|\/|-|–|to|per))\b/i;
    const NEG_WINDOWS = [
      /\bno\s+(?:\w+\s+){0,3}?(?:experience|knowledge|familiarity|background|expertise|understanding)\b[^.;]*?\b(?:required|needed|necessary|expected)\b/gi,
      /\bno\s+(?:prior\s+|previous\s+|formal\s+)?(?:experience|knowledge|familiarity|background|expertise)\s+(?:with|in|of|using)\b[^.;]*/gi,
      /\bno\s+(?:need|requirement)\s+(?:for|to know|of)\b[^.;]*/gi,
      /\b(?:do\s+not|don['’]t|won['’]t|will\s+not)\s+need\b[^.;]*/gi,
      /[^.;,]*\b(?:is|are)\s+(?:not\s+required|not\s+needed|not\s+necessary|optional)\b/gi,
      /\bnot\s+(?:just|only|merely|simply)\b[^.;]*/gi,
      /\bnot\s+(?:looking\s+for|seeking|expecting)\b[^.;]*/gi
    ];

    function cleanPasted(raw) {
      return raw
        .replace(/\r\n?/g, "\n")
        .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, " ")
        .replace(/<[^>]{0,200}>/g, " ")
        .replace(/https?:\/\/\S+/gi, " ")
        .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, " ")
        .replace(/&nbsp;|&amp;/g, m => (m === "&amp;" ? "&" : " "))
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ");
    }

    function headingKind(line) {
      let t = line.trim().replace(/^[#*_>\s]+|[*_\s]+$/g, "").replace(/\s*\([^)]*\)\s*$/, "").replace(/\s*:\s*$/, "").trim();
      if (!t || t.length > 70) return null;
      if (/[.!?]$/.test(t)) return null;
      if (HEAD_EXCLUDE.test(t)) return "exclude";
      if (HEAD_PREF.test(t)) return "preferred";
      if (HEAD_REQ.test(t) && !/[,;]/.test(t)) return "required";
      if (HEAD_OTHER.test(t)) return "other";
      return null;
    }

    function sentenceSpans(line, base) {
      const mask = line.replace(/\b(?:e\.g|i\.e|etc|vs|approx|incl)\./gi, m => "\u0001".repeat(m.length)).replace(/\b[A-Z]\.(?=[A-Z]\.)/g, m => "\u0001".repeat(m.length));
      const spans = []; let start = 0;
      const re = /[.!?]+(?=\s+[A-Z0-9“"(])|;/g; let m;
      while ((m = re.exec(mask))) { spans.push([start, m.index + m[0].length]); start = m.index + m[0].length; }
      spans.push([start, line.length]);
      const cut = [];
      for (const [a, b] of spans) {
        const seg = line.slice(a, b), m = INJECTION.exec(seg);
        if (m && m.index > 0 && /\S/.test(seg.slice(0, m.index))) { cut.push([a, a + m.index], [a + m.index, b]); } else cut.push([a, b]);
      }
      return cut.map(([a, b]) => ({ start: base + a, end: base + b, text: line.slice(a, b) })).filter(s => s.text.trim());
    }

    function splitItems(text, level) {
      const parts = []; let start = 0;
      const re = level === 1 ? /,(?![^()]*\))|\s+(?:but|while|whereas)\s+/gi : /\s+and\s+|,(?![^()]*\))|\s+(?:but|while|whereas)\s+/gi;
      let m; while ((m = re.exec(text))) { parts.push([start, m.index]); start = m.index + m[0].length; }
      parts.push([start, text.length]);
      return parts.map(([a, b]) => ({ a, b, text: text.slice(a, b) }));
    }
    const cueOf = t => PREF_CUE.test(t) ? "preferred" : REQ_CUE.test(t) ? "required" : null;

    /** returns a function rel offset -> category for one sentence */
    function categorizer(sentence, fallback) {
      const whole = cueOf(sentence);
      const both = PREF_CUE.test(sentence) && REQ_CUE.test(sentence);
      if (!both) return () => whole || fallback;
      for (const level of [1, 2]) {
        const items = splitItems(sentence, level);
        const cues = items.map(i => cueOf(i.text));
        const distinct = new Set(cues.filter(Boolean));
        if (distinct.size >= 2) {
          const filled = cues.map((c, i) => {
            if (c) return c;
            for (let j = i + 1; j < cues.length; j++) if (cues[j]) return cues[j];
            for (let j = i - 1; j >= 0; j--) if (cues[j]) return cues[j];
            return fallback;
          });
          return rel => { for (let i = 0; i < items.length; i++) if (rel >= items[i].a && rel <= items[i].b) return filled[i]; return fallback; };
        }
      }
      return () => whole || fallback;
    }

    function excerptAround(sentence, rel, len = 150) {
      const s = sentence.trim().replace(/\s+/g, " ");
      if (s.length <= len) return s;
      const pos = Math.max(0, Math.min(rel, s.length - 1));
      const a = Math.max(0, pos - Math.floor(len / 2));
      return (a > 0 ? "… " : "") + s.slice(a, a + len).trim() + (a + len < s.length ? " …" : "");
    }

    function analyzeJD(raw) {
      if (typeof raw !== "string") throw new TypeError("Text expected");
      if (raw.length > 30000) throw new RangeError("Paste up to 30,000 characters.");
      const txt = norm(cleanPasted(raw)).replace(/\n[ ]+/g, "\n").replace(/\n{3,}/g, "\n\n");
      const out = { chars: raw.length, items: [], setAside: [], review: [], skippedSections: [], instructionLike: 0, empty: false };
      if (!txt.trim()) { out.empty = true; return out; }
      const mentions = scan(txt);
      // walk the lines, tracking section state
      let section = "other", skipping = false, pos = 0, skippedLines = 0;
      const sentences = [];
      for (const line of txt.split("\n")) {
        const base = pos; pos += line.length + 1;
        const trimmed = line.trim();
        if (!trimmed) continue;
        const kind = headingKind(line);
        if (kind) {
          if (kind === "exclude") { skipping = true; out.skippedSections.push(trimmed.replace(/[:*#]+/g, "").slice(0, 40)); }
          else { skipping = false; section = kind; }
          continue;
        }
        if (NOISE_LINE.test(trimmed)) { skippedLines++; continue; }
        if (skipping) { skippedLines++; continue; }
        const body = line.replace(/^\s*(?:[-*•·▪◦►▶●○]|\d{1,2}[.)])\s+/, m => " ".repeat(m.length));
        for (const s of sentenceSpans(body, base)) sentences.push({ ...s, section });
      }
      const byIndex = mentions; // sorted
      const perSkill = new Map();
      const orLinks = [];
      for (const s of sentences) {
        const text = s.text; const lead = text.length - text.trimStart().length;
        if (INJECTION.test(text)) { out.instructionLike++; continue; }
        if (BENEFIT_LINE.test(text) && !/\b(?:experience|skills?|proficien|knowledge)\b/i.test(text)) { skippedLines++; continue; }
        let fallback = s.section, body = text, bodyOffset = 0;
        const pre = text.match(PREFIX);
        if (pre) {
          const lab = pre[1].toLowerCase();
          fallback = /prefer|nice|bonus|desired|plus/.test(lab) ? "preferred" : "required";
          bodyOffset = pre[0].length; body = text.slice(bodyOffset);
        }
        const inS = byIndex.filter(m => m.index >= s.start + bodyOffset && m.end <= s.end);
        const wins = [];
        for (const re of NEG_WINDOWS) { re.lastIndex = 0; let w; while ((w = re.exec(body))) wins.push([w.index, w.index + w[0].length]); }
        const cat = categorizer(body, fallback);
        const years = [];
        const yre = /(\d{1,2})\s*\+?\s*(?:-\s*\d{1,2}\s*)?(?:years?|yrs?)\b/gi; let ym;
        while ((ym = yre.exec(body))) years.push({ n: Number(ym[1]), at: ym.index, end: ym.index + ym[0].length });
        const used = [];
        let matchedHere = 0;
        inS.forEach((m, i) => {
          const rel = m.index - s.start - bodyOffset;
          const neg = wins.find(([a, b]) => rel >= a && rel < b);
          const e = excerptAround(body, rel);
          if (!perSkill.has(m.skill)) perSkill.set(m.skill, { skill: m.skill, mentions: 0, active: 0, category: null, excerpt: e, suppressed: [], years: null, orGroup: null });
          const rec = perSkill.get(m.skill); rec.mentions++;
          matchedHere++;
          if (neg) { rec.suppressed.push({ reason: "Marked as not needed or optional", excerpt: e }); return; }
          rec.active++;
          const c = cat(rel); const rank = { required: 3, preferred: 2, other: 1 };
          if (!rec.category || rank[c] > rank[rec.category]) { rec.category = c; rec.excerpt = e; }
          const y = years.filter(yy => yy.end <= rel && rel - yy.end < 70).pop();
          if (y && (!rec.years || y.n > rec.years)) rec.years = y.n;
          used.push({ m, rel });
          const prev = used[used.length - 2];
          if (prev) { const between = body.slice(prev.rel + (prev.m.end - prev.m.index), rel); if (/^\s*(?:,?\s*or|\/)\s*$/i.test(between)) orLinks.push([prev.m.skill, m.skill]); }
        });
        // review candidates
        const trimmedBody = body.trim();
        const durationOnly = years.filter(y => !inS.some(m => m.index - s.start - bodyOffset >= y.end && m.index - s.start - bodyOffset - y.end < 70));
        for (const y of durationOnly) out.review.push({ kind: "duration", text: excerptAround(body, y.at, 140), note: "A length of experience is requested. Duration is not established from dated windows alone, so no pass or fail is shown." });
        if (EDU.test(trimmedBody) && trimmedBody.length < 260) out.review.push({ kind: "education", text: excerptAround(body, 0, 140), note: "Education requirements are not matched to skills. See the Education section." });
        else if (LOGISTICS.test(trimmedBody) && trimmedBody.length < 260) out.review.push({ kind: "logistics", text: excerptAround(body, 0, 140), note: "Work authorization, location and similar conditions are not assessed here." });
        else if (!matchedHere && (cueOf(trimmedBody) || fallback !== "other") && trimmedBody.length > 24 && !durationOnly.length) out.review.push({ kind: "unmatched", text: excerptAround(body, 0, 160), note: "No recognized term in this line. Review it yourself or edit the text and check again." });
      }
      // OR groups
      const parent = new Map(); const find = x => { while (parent.get(x) && parent.get(x) !== x) x = parent.get(x); return x; };
      for (const [a, b] of orLinks) { if (!parent.has(a)) parent.set(a, a); if (!parent.has(b)) parent.set(b, b); parent.set(find(a), find(b)); }
      const groupMembers = new Map();
      for (const k of parent.keys()) { const r = find(k); if (!groupMembers.has(r)) groupMembers.set(r, []); groupMembers.get(r).push(k); }
      let gi = 0; for (const members of groupMembers.values()) { gi++; for (const k of members) if (perSkill.get(k)) perSkill.get(k).orGroup = "or" + gi; }
      for (const rec of perSkill.values()) {
        if (rec.active > 0) out.items.push({ skill: rec.skill, category: rec.category || "other", mentions: rec.mentions, excerpt: rec.excerpt, orGroup: rec.orGroup, years: rec.years, restored: false });
        else out.setAside.push({ skill: rec.skill, reason: rec.suppressed[0].reason, excerpt: rec.suppressed[0].excerpt });
      }
      out.items.sort((a, b) => ({ required: 0, preferred: 1, other: 2 }[a.category] - { required: 0, preferred: 1, other: 2 }[b.category]) || a.skill.localeCompare(b.skill));
      out.review = dedupeReview(out.review).slice(0, 12);
      out.skippedLines = skippedLines;
      out.empty = out.items.length === 0 && out.setAside.length === 0;
      return out;
    }
    function dedupeReview(list) { const seen = new Set(); return list.filter(r => { const k = r.kind + "|" + r.text; if (seen.has(k)) return false; seen.add(k); return true; }); }

    /* ---------- Layer 3: evaluation ---------- */
    const CLARITY = { employment: 6, "public team": 5, "local team": 4, "resume project": 3, coursework: 3, leadership: 3, "public archive": 2 };
    const statusClass = s => s === "supported" ? "supported" : (s === "listed" || s === "older listing") ? "listed" : "unverified";

    function evaluate(items) {
      const concepts = items.map(it => {
        const d = detail(it.skill, Array(Math.max(1, it.mentions)).fill(it.skill));
        const cls = statusClass(d.status);
        const rel = (copy.related || {})[it.skill] || null;
        return { ...it, status: d.status, cls, detail: d, related: cls === "unverified" ? rel : null };
      });
      const counts = {
        recognized: concepts.length,
        supported: concepts.filter(c => c.cls === "supported").length,
        listed: concepts.filter(c => c.cls === "listed").length,
        unverified: concepts.filter(c => c.cls === "unverified").length
      };
      const byCat = cat => concepts.filter(c => c.category === cat);
      const cardMap = new Map();
      for (const c of concepts) {
        if (c.cls !== "supported") continue;
        for (const id of data.skills[c.skill].cards) {
          if (!cardMap.has(id)) cardMap.set(id, { card: cardIndex.get(id), req: new Set(), pref: new Set(), other: new Set(), named: false });
          const e = cardMap.get(id);
          (c.category === "required" ? e.req : c.category === "preferred" ? e.pref : e.other).add(c.skill);
          if ((e.card.personalSubset || []).includes(c.skill)) e.named = true;
        }
      }
      const cards = [...cardMap.values()].sort((a, b) =>
        b.req.size - a.req.size || b.pref.size - a.pref.size || b.other.size - a.other.size ||
        (b.named - a.named) || ((CLARITY[b.card.evidence] || 0) - (CLARITY[a.card.evidence] || 0)) || a.card.title.localeCompare(b.card.title))
        .map(e => ({ card: e.card, required: [...e.req], preferred: [...e.pref], other: [...e.other], named: e.named,
          why: explain(e) }));
      // top three: greedy by new concepts covered (favours coverage over duplicates)
      const covered = new Set(), top = [], pool = cards.slice();
      while (top.length < 3 && pool.length) {
        let best = -1, bestGain = -1;
        pool.forEach((c, i) => { const gain = [...c.required, ...c.preferred, ...c.other].filter(s => !covered.has(s)).length; if (gain > bestGain) { best = i; bestGain = gain; } });
        if (bestGain <= 0) break;
        const [pick] = pool.splice(best, 1); top.push(pick); [...pick.required, ...pick.preferred, ...pick.other].forEach(s => covered.add(s));
      }
      // OR groups
      const groups = {};
      for (const c of concepts) if (c.orGroup) (groups[c.orGroup] = groups[c.orGroup] || []).push(c);
      const orGroups = Object.values(groups).map(m => ({ skills: m.map(x => x.skill), category: m[0].category, anyCovered: m.some(x => x.cls === "supported") }));
      return { counts, concepts, cards, top, orGroups, categories: { required: byCat("required").length, preferred: byCat("preferred").length, other: byCat("other").length } };
    }
    function explain(e) {
      const bits = [];
      if (e.req.size) bits.push("covers required " + [...e.req].join(", "));
      if (e.pref.size) bits.push("preferred " + [...e.pref].join(", "));
      if (e.other.size) bits.push("also " + [...e.other].join(", "));
      return bits.join("; ");
    }

    function headline(counts) {
      const { recognized: r, supported: s, listed: l, unverified: u } = counts;
      if (!r) return "No recognized terms.";
      const one = n => n === 1 ? "One" : String(n);
      const parts = [`${s} of ${r} recognized concept${r === 1 ? "" : "s"} ${s === 1 ? "has an example" : "have examples"}.`];
      if (l) parts.push(`${one(l)} appear${l === 1 ? "s" : ""} only on the resume.`);
      if (u) parts.push(`${one(u)} ${u === 1 ? "has" : "have"} no documented example.`);
      return parts.join(" ");
    }

    function skillTimeline(skill) {
      const d = detail(skill, [skill]);
      const cards = data.skills[skill].cards.map(id => cardIndex.get(id));
      const roleCards = cards.filter(c => c.evidence === "employment" && c.interval);
      const seen = new Set(), roleWindows = [];
      for (const c of roleCards) { const k = c.interval.join("/"); if (seen.has(k)) continue; seen.add(k); roleWindows.push({ interval: c.interval, months: unionMonths([c.interval]), href: c.href, label: c.source.includes("internship") || c.group === "cdpg-intern" ? "CDPG internship" : "CDPG Data Scientist" }); }
      const otherDated = cards.filter(c => c.evidence !== "employment" && c.interval).map(c => ({ interval: c.interval, href: c.href, title: c.title, when: c.when }));
      const artifacts = cards.filter(c => c.artifactMonths && c.artifactMonths.length).map(c => ({ months: c.artifactMonths, href: c.href, title: c.title }));
      const undated = cards.filter(c => !c.interval && !(c.artifactMonths || []).length).map(c => ({ href: c.href, title: c.title, when: c.when }));
      const firstDated = [...roleWindows.map(r => r.interval[0]), ...otherDated.map(o => o.interval[0])].sort()[0] || d.earliestDatedWindow || null;
      const latest = [...roleWindows.map(r => r.interval[1]), ...otherDated.map(o => o.interval[1]), ...artifacts.flatMap(a => a.months)].sort().at(-1) || null;
      return { skill, status: d.status, roleWindows, otherDated, artifacts, undated, first: firstDated, latest, employmentWindowMonths: d.employmentWindowMonths, distinctExamples: d.contexts, firstFmt: firstDated ? fmtMonth(firstDated) : null, latestFmt: latest ? fmtMonth(latest) : null, inspect: d.results[0]?.href || null };
    }

    function durationNote(skill, years) {
      const t = skillTimeline(skill);
      const wins = t.roleWindows.map(r => `${r.label} ${fmtMonth(r.interval[0])} – ${fmtMonth(r.interval[1])} (${r.months} months)`);
      return { requested: years, text: "Duration not established. Supporting windows: " + (wins.length ? wins.join("; ") : "none dated for this concept") + ". Windows are role dates, not a log of daily use." };
    }

    /* ---------- Layer 4: single-query search ---------- */
    const STOP = new Set("a an and are as at be by for from in is it of on or that the this to with i my me do you your".split(" "));
    const tok = s => (norm(s).toLowerCase().replace(/(\d),(\d)/g, "$1$2").match(/[\p{L}\p{N}][\p{L}\p{N}.+#]*/gu) || []).filter(t => !STOP.has(t));
    const stem = t => t.replace(/(?:ing|ed|es|s)$/i, "");
    const docs = data.cards.map(c => {
      const text = [c.title, c.question, c.summary, (c.skills || []).join(" "), c.stack, c.pipeline].filter(Boolean).join(" . ");
      const tokens = tok(text).map(stem);
      const tf = new Map(); tokens.forEach(t => tf.set(t, (tf.get(t) || 0) + 1));
      const titleTok = new Set(tok(c.title).map(stem)); const skillTok = new Set(tok((c.skills || []).join(" ")).map(stem));
      return { id: c.id, tf, len: tokens.length, titleTok, skillTok, text, norm: norm(text).toLowerCase().replace(/(\d),(\d)/g, "$1$2") };
    });
    const df = new Map(); docs.forEach(d => d.tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1)));
    const avgLen = docs.reduce((a, d) => a + d.len, 0) / docs.length;
    const idf = t => Math.log(1 + (docs.length - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5));

    const sentencesOf = text => (text.match(/[^.!?]+[.!?]?/g) || []).map(s => s.trim()).filter(Boolean);
    function bestSentence(card, terms) {
      const ss = sentencesOf(card.summary || "");
      let best = ss[0] || "", sc = -1;
      for (const s of ss) { const low = s.toLowerCase(); const n = terms.filter(t => low.includes(t.toLowerCase())).length; if (n > sc) { sc = n; best = s; } }
      return best;
    }
    const howUsed = card => ({ employment: "Documented in professional experience", leadership: "Leadership record", "public team": "Used in a team project", "local team": "Used in a team coursework project", "resume project": "Resume-listed project", coursework: "Coursework", "public archive": "Public repository" }[card.evidence] || "Project evidence");

    function mkResult(card, extra) {
      return Object.assign({ id: card.id, heading: card.title, href: card.href, when: card.when, type: card.evidence, how: howUsed(card), sentence: bestSentence(card, []), proof: [card.url, card.inspect].filter(Boolean) }, extra);
    }

    function search(queryRaw) {
      const q = norm(String(queryRaw || "")).slice(0, 200);
      const res = { query: q, exact: [], skills: [], phrases: [], org: [], measure: [], related: [], gaps: [], listed: [], note: null };
      if (!q) return res;
      const ql = q.toLowerCase().replace(/(\d),(\d)/g, "$1$2");
      const seen = new Set();
      const push = (list, r) => { const key = r.id + "|" + (r.matched || ""); if (seen.has(key)) return; seen.add(key); list.push(r); };
      // 1 titles and title aliases
      for (const c of data.cards) {
        const t = norm(c.title).toLowerCase();
        const aliases = ((copy.cards?.[c.id]?.aliases) || []).map(a => a.toLowerCase());
        if (t === ql || (ql.length >= 3 && (t.startsWith(ql) || aliases.includes(ql)))) push(res.exact, mkResult(c, { matched: c.title, sentence: sentencesOf(c.summary)[0] }));
      }
      // 2 curated phrases
      for (const p of copy.phrases || []) if (p.keys.some(k => ql === k || ql.includes(k))) for (const id of p.cards) { const c = cardIndex.get(id); push(res.phrases, mkResult(c, { matched: p.label, sentence: bestSentence(c, [p.label]) })); }
      // 3 dictionary concepts
      const whole = lowerNames.get(ql);
      const m = match(q);
      const concepts = new Map(m.hits.map(h => [h.skill, h]));
      if (whole && !concepts.has(whole)) concepts.set(whole, detail(whole, [q]));
      for (const h of concepts.values()) {
        const cls = statusClass(h.status);
        if (cls === "supported") {
          for (const r of h.results) { const c = cardIndex.get(r.href.slice(1)); push(res.skills, mkResult(c, { matched: h.skill, skill: h.skill, sentence: bestSentence(c, [h.skill, ...h.terms]) })); }
        } else if (cls === "listed") res.listed.push({ skill: h.skill, label: h.status === "listed" ? "Listed on resume, no dated example located" : "Earlier resume listing only", href: "#skills-listed" });
        else { const rel = (copy.related || {})[h.skill]; res.gaps.push({ skill: h.skill, related: rel ? rel.cards.map(id => ({ id, title: cardIndex.get(id).title, href: "#" + id })) : [], note: rel ? rel.note : null }); }
      }
      // 4 organizations and data sources (context, never employment)
      for (const org of copy.orgTerms || []) if (ql === org.toLowerCase() || (ql.length >= 3 && org.toLowerCase().startsWith(ql))) {
        for (const c of data.cards) if ((c.summary + " " + (c.stack || "") + " " + (c.pipeline || "")).toLowerCase().includes(org.toLowerCase())) push(res.org, mkResult(c, { matched: org, sentence: bestSentence(c, [org]) }));
      }
      // 5 measures and numbers
      if (/\d/.test(ql)) {
        const needle = ql.replace(/\s+/g, " ");
        for (let i = 0; i < docs.length; i++) if (docs[i].norm.includes(needle) && needle.length >= 2) { const c = data.cards[i]; push(res.measure, mkResult(c, { matched: q, sentence: bestSentence(c, [q.replace(/(\d)(?=(\d{3})+\b)/g, "$1,"), q]) })); }
      }
      // 6 local full text
      const qt = tok(q).map(stem);
      if (qt.length && !res.exact.length && !res.skills.length && !res.measure.length && !res.phrases.length) {
        const scored = docs.map((d, i) => {
          let s = 0, hit = 0;
          for (const t of qt) { const f = d.tf.get(t) || 0; if (!f) continue; hit++; s += idf(t) * ((f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.len / avgLen))) + (d.titleTok.has(t) ? 1.5 : 0) + (d.skillTok.has(t) ? 0.6 : 0); }
          return { i, s: hit ? s * (0.6 + 0.4 * hit / qt.length) : 0, hit };
        }).filter(x => x.s > 0.9).sort((a, b) => b.s - a.s || data.cards[a.i].title.localeCompare(data.cards[b.i].title)).slice(0, 6);
        for (const x of scored) { const c = data.cards[x.i]; push(res.related, mkResult(c, { matched: q, sentence: bestSentence(c, qt) })); }
      }
      return res;
    }

    function sessionState(items) { return items.map(i => ({ skill: i.skill, category: i.category, mentions: i.mentions, orGroup: i.orGroup || null, years: i.years || null })); }
    return { sessionState, match, scan, analyzeJD, evaluate, headline, search, skillTimeline, durationNote, detail, unionMonths, norm, fmtMonth, data, cardIndex, statusClass, howUsed };
  }
  return { createEngine, unionMonths, norm, fmtMonth };
});
