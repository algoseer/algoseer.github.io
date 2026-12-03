// Renders publications.bib client-side (replaces BibBase).
(function () {
  var root = document.getElementById("publications");
  if (!root) return;

  var ACCENTS = {
    '"': { a: "ä", e: "ë", i: "ï", o: "ö", u: "ü", A: "Ä", E: "Ë", I: "Ï", O: "Ö", U: "Ü" },
    "'": { a: "á", e: "é", i: "í", o: "ó", u: "ú", A: "Á", E: "É", I: "Í", O: "Ó", U: "Ú", c: "ć", n: "ń", s: "ś", z: "ź" },
    "`": { a: "à", e: "è", i: "ì", o: "ò", u: "ù" },
    "^": { a: "â", e: "ê", i: "î", o: "ô", u: "û" },
    "~": { a: "ã", n: "ñ", o: "õ" },
    "c": { c: "ç", C: "Ç", s: "ş", S: "Ş" },
    "v": { c: "č", s: "š", z: "ž", C: "Č", S: "Š", Z: "Ž", r: "ř", e: "ě", n: "ň" }
  };

  function clean(s) {
    return s
      .replace(/\\([`'^"~cv])\s*\{?\\?([A-Za-z])\}?/g, function (m, acc, ch) {
        return (ACCENTS[acc] && ACCENTS[acc][ch]) || ch;
      })
      .replace(/\\ss\b/g, "ß").replace(/\\&/g, "&").replace(/\\_/g, "_").replace(/\\%/g, "%")
      .replace(/--+/g, "–").replace(/[{}]/g, "").replace(/\s+/g, " ").trim();
  }

  function parse(text) {
    var entries = [], re = /@(\w+)\s*\{\s*([^,\s]+)\s*,/g, m;
    while ((m = re.exec(text))) {
      var start = re.lastIndex, depth = 1, i = start;
      while (i < text.length && depth > 0) {
        var c = text[i++];
        if (c === "{") depth++; else if (c === "}") depth--;
      }
      var body = text.slice(start, i - 1), fields = {}, fr = /(\w+)\s*=\s*/g, fm;
      while ((fm = fr.exec(body))) {
        var p = fr.lastIndex, val;
        if (body[p] === "{") {
          var d = 1, j = p + 1;
          while (j < body.length && d > 0) { var ch = body[j++]; if (ch === "{") d++; else if (ch === "}") d--; }
          val = body.slice(p + 1, j - 1); fr.lastIndex = j;
        } else {
          var e = body.slice(p).search(/[,\n]/); if (e < 0) e = body.length - p;
          val = body.slice(p, p + e).replace(/^"|"$/g, ""); fr.lastIndex = p + e;
        }
        fields[fm[1].toLowerCase()] = val;
      }
      entries.push({ type: m[1].toLowerCase(), key: m[2], f: fields, raw: text.slice(m.index, i) });
      re.lastIndex = i;
    }
    return entries;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function link(label, href) {
    var a = el("a", null, label); a.href = href; a.rel = "noopener"; return a;
  }

  function venue(f) {
    var v = clean(f.journal || f.booktitle || "");
    if (f.volume) v += " " + clean(f.volume) + (f.number ? "(" + clean(f.number) + ")" : "");
    if (f.pages) v += ", pp. " + clean(f.pages);
    return v;
  }

  function typeOf(e) {
    if (e.f.eprint || /corr/i.test(e.f.journal || "")) return "Preprints";
    return e.type === "article" ? "Journal articles" : "Conference papers";
  }
  var TYPE_ORDER = ["Journal articles", "Conference papers", "Preprints"];

  function entryNode(e) {
    var f = e.f, li = el("li", "pub");
    li.appendChild(el("div", "pub-title", clean(f.title || "")));
    li.appendChild(el("div", "pub-authors",
      (f.author || "").split(/\s+and\s+/).map(clean).join(", ")));
    li.appendChild(el("div", "pub-venue", venue(f) + (f.year ? " (" + f.year + ")" : "")));
    var links = el("div", "pub-links"), pre = el("pre", "pub-bib", e.raw);
    pre.hidden = true;
    if (f.doi) links.appendChild(link("DOI", "https://doi.org/" + f.doi));
    if (f.url && (!f.doi || f.url.indexOf("doi.org") < 0)) links.appendChild(link("URL", f.url));
    var btn = el("a", null, "BibTeX"); btn.href = "#";
    btn.addEventListener("click", function (ev) { ev.preventDefault(); pre.hidden = !pre.hidden; });
    links.appendChild(btn);
    li.appendChild(links); li.appendChild(pre);
    return li;
  }

  function render(entries, mode) {
    var list = document.getElementById("pub-groups");
    list.textContent = "";
    var groups = {}, keys;
    entries.forEach(function (e) {
      var k = mode === "type" ? typeOf(e) : e.f.year;
      (groups[k] = groups[k] || []).push(e);
    });
    keys = Object.keys(groups).sort(mode === "type"
      ? function (a, b) { return TYPE_ORDER.indexOf(a) - TYPE_ORDER.indexOf(b); }
      : function (a, b) { return b - a; });
    keys.forEach(function (k) {
      list.appendChild(el("h2", null, k));
      var ul = el("ul", "pub-list");
      groups[k].sort(function (a, b) { return (b.f.year || 0) - (a.f.year || 0); })
        .forEach(function (e) { ul.appendChild(entryNode(e)); });
      list.appendChild(ul);
    });
  }

  function controls(entries) {
    var bar = el("div", "pub-controls", "Group by: ");
    ["year", "type"].forEach(function (mode, i) {
      var b = el("button", "pub-group-btn", mode === "year" ? "Year" : "Type");
      b.type = "button";
      b.setAttribute("aria-pressed", i === 0 ? "true" : "false");
      b.addEventListener("click", function () {
        Array.prototype.forEach.call(bar.querySelectorAll("button"), function (x) {
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        render(entries, mode);
      });
      bar.appendChild(b);
    });
    root.appendChild(bar);
    root.appendChild(el("div")).id = "pub-groups";
    render(entries, "year");
  }

  fetch("/research/publications.bib")
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(function (t) { controls(parse(t)); })
    .catch(function () {
      var p = el("p", null, "Could not load publications. ");
      p.appendChild(link("View on DBLP", "https://dblp.org/pid/78/2996-4.html"));
      root.appendChild(p);
    });
})();
