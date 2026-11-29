// Leons Rezepte – kleine Helfer ohne Abhängigkeiten.
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const zahl = (x) => {
    const r = Math.abs(x) >= 100 ? Math.round(x) : Math.round(x * 10) / 10;
    return String(r).replace(".", ",");
  };

  // ---- Suche (Startseite): Freitext + Status + Bereich
  const feld = $("#suchfeld");
  const indexEl = $("#suchindex");
  const STATUS_NAME = { aktiv: "Aktiv", unfertig: "Unfertig", archiv: "Archiv", idee: "Idee" };
  if (feld && indexEl) {
    const index = JSON.parse(indexEl.textContent);
    const liste = $("#treffer"), zahlEl = $("#treffer-zahl"), bereichSel = $("#such-bereich");
    const chips = $$("[data-such-st]");
    const aktiveStati = () => chips.filter((c) => c.getAttribute("aria-pressed") === "true").map((c) => c.dataset.suchSt);
    const zeige = () => {
      const woerter = feld.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      const stati = aktiveStati(), bereich = bereichSel.value;
      const gefiltert = stati.length < chips.length || bereich;
      if (!woerter.length && !gefiltert) { liste.hidden = true; zahlEl.hidden = true; liste.innerHTML = ""; return; }
      const rang = (e) => ({ aktiv: 0, unfertig: 1, archiv: 2, idee: 3 }[e.v ? "archiv" : e.s] ?? 4);
      const treffer = index
        .filter((e) => stati.includes(e.v ? "archiv" : e.s) && (!bereich || e.bid === bereich) && woerter.every((w) => e.q.includes(w)))
        .sort((a, b) => rang(a) - rang(b) || a.t.localeCompare(b.t, "de"));
      zahlEl.textContent = `${treffer.length} Treffer`;
      zahlEl.hidden = false;
      liste.innerHTML = treffer.length
        ? treffer.slice(0, 200).map((e) => {
            const st = e.v ? "archiv" : e.s;
            const marke = e.v ? "Ältere Version" : (st !== "aktiv" ? STATUS_NAME[st] : "");
            return `<li class="st-${st}"><a href="${e.u}"><span>${esc(e.t)}</span><small>${esc(e.b)}${marke ? ` <em class="marke-status ${st}">${marke}</em>` : ""}</small></a></li>`;
          }).join("")
        : '<li class="leise" style="padding:9px 10px">Nichts gefunden.</li>';
      liste.hidden = false;
    };
    feld.addEventListener("input", zeige);
    bereichSel.addEventListener("change", zeige);
    chips.forEach((c) => c.addEventListener("click", () => {
      c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") === "true" ? "false" : "true"); zeige();
    }));
    feld.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { const a = $("a", liste); if (a) location.href = a.href; }
      if (e.key === "Escape") { feld.value = ""; zeige(); }
    });
  }

  // ---- Filterleiste auf Bereichsseiten
  $$("[data-filterbar]").forEach((bar) => {
    const chips = $$("[data-st]", bar), text = $("[data-filter-text]", bar), leer = $(".filter-leer", bar);
    const nurNeu = $("[data-nur-neu]", bar);
    const items = $$("[data-filter-item]");
    const anwenden = () => {
      const stati = chips.filter((c) => c.getAttribute("aria-pressed") === "true").map((c) => c.dataset.st);
      const woerter = text.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      let sichtbar = 0;
      items.forEach((el) => {
        const st = (el.dataset.status || "").split(" ");
        const neuOk = !nurNeu || nurNeu.getAttribute("aria-pressed") !== "true" || el.hasAttribute("data-neu");
        const ok = neuOk && st.some((s) => stati.includes(s)) && woerter.every((w) => (el.dataset.q || "").includes(w));
        el.hidden = !ok; if (ok) sichtbar++;
      });
      $$("[data-filter-gruppe]").forEach((g) => { g.hidden = !$$("[data-filter-item]", g).some((el) => !el.hidden); });
      leer.hidden = sichtbar > 0;
    };
    chips.forEach((c) => c.addEventListener("click", () => {
      c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") === "true" ? "false" : "true"); anwenden();
    }));
    if (nurNeu) nurNeu.addEventListener("click", () => {
      nurNeu.setAttribute("aria-pressed", nurNeu.getAttribute("aria-pressed") === "true" ? "false" : "true"); anwenden();
    });
    text.addEventListener("input", anwenden);
  });
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }

  // ---- Kopieren (xBloom-App)
  $$("[data-kopie]").forEach((knopf) => {
    knopf.addEventListener("click", async () => {
      const text = knopf.dataset.kopie;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = Object.assign(document.createElement("textarea"), { value: text });
        ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove();
      }
      knopf.dataset.ok = "";
      setTimeout(() => delete knopf.dataset.ok, 1800);
    });
  });

  // ---- Skalierung
  $$(".skalierer input").forEach((input) => {
    const basis = parseFloat(input.dataset.basis) || 1;
    const update = () => {
      const f = (parseFloat(String(input.value).replace(",", ".")) || basis) / basis;
      $$("[data-menge]").forEach((el) => { el.textContent = zahl(parseFloat(el.dataset.menge) * f); });
    };
    input.addEventListener("input", update);
  });

  // ---- Zutaten abhaken
  $$(".abhaken").forEach((tr) => tr.addEventListener("click", () => tr.classList.toggle("erledigt")));

  // ---- Kochmodus: Display wach halten, Schritt für Schritt
  let wakeLock = null;
  const wachHalten = async () => {
    try { if ("wakeLock" in navigator) wakeLock = await navigator.wakeLock.request("screen"); } catch { /* egal */ }
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && document.body.classList.contains("kochmodus")) wachHalten();
  });
  const schritte = $$(".schritt");
  const setzeAktiv = (i) => {
    schritte.forEach((s, j) => {
      s.classList.toggle("aktiv", j === i);
      s.classList.toggle("erledigt", j < i);
    });
    if (schritte[i]) schritte[i].scrollIntoView({ behavior: "smooth", block: "center" });
  };
  $$("[data-kochmodus]").forEach((knopf) => {
    knopf.addEventListener("click", async () => {
      const an = document.body.classList.toggle("kochmodus");
      knopf.textContent = an ? "Kochmodus beenden" : "Kochmodus";
      if (an) { await wachHalten(); setzeAktiv(0); }
      else { wakeLock?.release(); wakeLock = null; schritte.forEach((s) => s.classList.remove("aktiv", "erledigt")); }
    });
  });
  schritte.forEach((s, i) => s.addEventListener("click", (e) => {
    if (!document.body.classList.contains("kochmodus") || e.target.closest(".timer")) return;
    setzeAktiv(s.classList.contains("aktiv") ? i + 1 : i);
  }));

  // ---- Timer
  const fmtZeit = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  let audio = null;
  const piep = () => {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.35, 0.7].forEach((t) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
        g.gain.setValueAtTime(0.25, audio.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + t + 0.3);
        o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.3);
      });
    } catch { /* kein Audio */ }
    navigator.vibrate?.([300, 150, 300]);
  };
  $$(".timer").forEach((t) => {
    const dauer = parseInt(t.dataset.sekunden, 10);
    let ende = null, iv = null;
    const stop = () => { clearInterval(iv); iv = null; ende = null; t.classList.remove("laeuft"); };
    t.addEventListener("click", () => {
      if (t.classList.contains("fertig")) { t.classList.remove("fertig"); t.textContent = `▶ ${fmtZeit(dauer)}`; return; }
      if (iv) { stop(); t.textContent = `▶ ${fmtZeit(dauer)}`; return; }
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();  // im Klick freischalten
      ende = Date.now() + dauer * 1000;
      t.classList.add("laeuft");
      const tick = () => {
        const rest = Math.max(0, Math.round((ende - Date.now()) / 1000));
        t.textContent = `■ ${fmtZeit(rest)}`;
        if (rest === 0) { stop(); t.classList.add("fertig"); t.textContent = `✓ ${t.dataset.titel} fertig`; piep(); }
      };
      tick(); iv = setInterval(tick, 500);
    });
  });

  // ---- Nach oben
  const hoch = $(".nach-oben");
  if (hoch) {
    addEventListener("scroll", () => { hoch.hidden = scrollY < 600; }, { passive: true });
    hoch.addEventListener("click", () => scrollTo({ top: 0, behavior: "smooth" }));
  }
})();

/* ---------- Kochzähler ----------
   Ohne Verbindung: Zählung nur in diesem Browser (localStorage).
   Mit GitHub-Token (fine-grained, nur Contents: Read and write für dieses Repo): jede Änderung
   wird als Commit in content/gekocht.json geschrieben und gilt dann auf allen Geräten. */
(() => {
  const el = document.querySelector("[data-zaehler]");
  if (!el) return;
  const REPO = "leonfilla/leonfilla.github.io", DATEI = "content/gekocht.json";
  const key = el.dataset.key, build = +el.dataset.build;
  const zahl = el.querySelector("[data-kz-zahl]"), info = el.querySelector("[data-kz-info]"), sync = el.querySelector("[data-kz-sync]");
  const minus = el.querySelector('[data-kz="-1"]');
  const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
               set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
               del(k) { try { localStorage.removeItem(k); } catch {} } };
  const LK = "kz:" + key;
  const heute = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const fmt = (d) => d ? d.split("-").reverse().join(".") : "";
  let stand = { n: +el.dataset.n || 0, zuletzt: el.dataset.zuletzt || "" };
  const lokal = ls.get(LK);
  if (lokal && lokal.t > build) stand = { n: lokal.n, zuletzt: lokal.zuletzt };
  const token = () => (ls.get("kz:token") || "");

  function zeige(text) {
    zahl.textContent = stand.n + "×";
    minus.disabled = stand.n <= 0;
    info.textContent = text || (stand.zuletzt ? "zuletzt " + fmt(stand.zuletzt) : "");
    sync.hidden = false;
    sync.textContent = token() ? "synchronisiert" : "nur auf diesem Gerät · verbinden";
  }
  const b64dec = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, "")), (c) => c.charCodeAt(0)));
  const b64enc = (s) => { const b = new TextEncoder().encode(s); let x = ""; b.forEach((c) => (x += String.fromCharCode(c))); return btoa(x); };

  async function schreibeRepo(delta, versuch = 0) {
    const h = { Authorization: "Bearer " + token(), Accept: "application/vnd.github+json" };
    const url = `https://api.github.com/repos/${REPO}/contents/${DATEI}`;
    const r = await fetch(url + "?ref=main", { headers: h, cache: "no-store" });
    if (!r.ok) throw new Error(r.status === 401 ? "Token ungültig" : "GitHub " + r.status);
    const f = await r.json();
    const daten = JSON.parse(b64dec(f.content) || "{}");
    const e = daten[key] || { n: 0 };
    e.n = Math.max(0, (e.n || 0) + delta);
    if (delta > 0) e.zuletzt = heute();
    if (e.n === 0) delete daten[key]; else daten[key] = e;
    const sortiert = Object.fromEntries(Object.keys(daten).sort().map((k) => [k, daten[k]]));
    const p = await fetch(url, { method: "PUT", headers: h, body: JSON.stringify({
      message: `Gekocht: ${key} (${delta > 0 ? "+1" : "−1"} → ${e.n})`, sha: f.sha, branch: "main",
      content: b64enc(JSON.stringify(sortiert, null, 1) + "\n") }) });
    if (p.status === 409 && versuch < 2) return schreibeRepo(delta, versuch + 1);
    if (!p.ok) throw new Error("GitHub " + p.status);
    return e;
  }

  async function aendern(delta) {
    if (delta < 0 && stand.n <= 0) return;
    const vorher = { ...stand };
    stand.n += delta;
    if (delta > 0) stand.zuletzt = heute();
    ls.set(LK, { ...stand, t: Date.now() });
    zeige(token() ? "speichere …" : "");
    if (!token()) return;
    el.querySelectorAll(".kz-knopf").forEach((b) => (b.disabled = true));
    try {
      const e = await schreibeRepo(delta);
      stand = { n: e.n, zuletzt: e.zuletzt || "" };
      ls.set(LK, { ...stand, t: Date.now() });
      zeige("gespeichert");
      setTimeout(() => zeige(), 2000);
    } catch (err) {
      stand = vorher; ls.set(LK, { ...stand, t: Date.now() });
      zeige("nicht gespeichert: " + err.message);
    } finally { el.querySelectorAll(".kz-knopf").forEach((b) => (b.disabled = false)); minus.disabled = stand.n <= 0; }
  }

  function formular() {
    if (el.querySelector(".kz-form")) return;
    const f = document.createElement("form");
    f.className = "kz-form";
    f.innerHTML = token()
      ? `<span>Zähler werden per GitHub-Token auf allen Geräten gespeichert.</span><div><button type="button" data-trennen>Token von diesem Gerät entfernen</button><button type="button" data-zu>Schließen</button></div>`
      : `<span>Damit der Zähler auf allen Geräten gilt: einen fine-grained GitHub-Token anlegen (nur Repository <b>leonfilla.github.io</b>, Berechtigung <b>Contents: Read and write</b>) und hier einmal pro Gerät eintragen. Er bleibt nur in diesem Browser gespeichert.</span>
         <input type="password" name="t" autocomplete="off" placeholder="github_pat_…" aria-label="GitHub-Token"><div><button type="submit">Verbinden</button><button type="button" data-zu>Abbrechen</button></div>`;
    el.append(f);
    f.addEventListener("click", (e) => {
      if (e.target.matches("[data-zu]")) f.remove();
      if (e.target.matches("[data-trennen]")) { ls.del("kz:token"); f.remove(); zeige(); }
    });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const t = f.t.value.trim(); if (!t) return;
      const r = await fetch(`https://api.github.com/repos/${REPO}`, { headers: { Authorization: "Bearer " + t } }).catch(() => null);
      if (!r || !r.ok || !(await r.json()).permissions?.push) { f.querySelector("span").textContent = "Dieser Token hat keinen Schreibzugriff auf das Repository."; return; }
      ls.set("kz:token", t); f.remove(); zeige("verbunden");
    });
  }

  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-kz]"); if (b) aendern(+b.dataset.kz);
    if (e.target.closest("[data-kz-sync]")) formular();
  });
  zeige();
})();
