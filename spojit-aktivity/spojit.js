// Spojovač aktivit: připojení ke Stravě (OAuth), výběr aktivit, mapa, sloučení a nahrání zpět.
// Výpočty jsou v jadro.js. Klíče a přihlášení se ukládají jen v tomto prohlížeči (localStorage).
// ochrana proti vložení stránky do cizího rámečku (clickjacking): ve vloženém rámečku se obsah skryje
if (window.top !== window.self) { document.documentElement.classList.add("framed"); try { window.top.location.replace(window.self.location.href); } catch (e) { } }
(function () {
  "use strict";
  const J = window.Jadro, L = window.L;
  const $ = id => document.getElementById(id);
  const API = "https://www.strava.com/api/v3", TOKEN = "https://www.strava.com/oauth/token";
  const KLIC = "spojit.strava", STAV = "spojit.oauthState";
  const OPRAVNENI = "read,activity:read_all,activity:write";
  const NA_STRANKU = 30;
  const BARVY = ["#8B3DFF", "#36c5f0", "#FF8A3D", "#3DDC84", "#FF4FA3", "#F5D90A"];
  const DRUHY = [["Run", "Běh"], ["TrailRun", "Trailový běh"], ["Walk", "Chůze"], ["Hike", "Turistika"], ["Ride", "Kolo"], ["GravelRide", "Gravel"],
    ["MountainBikeRide", "Horské kolo"], ["EBikeRide", "Elektrokolo"], ["VirtualRide", "Virtuální jízda"], ["VirtualRun", "Virtuální běh"], ["Swim", "Plavání"], ["Workout", "Trénink"]];
  const druhText = t => (DRUHY.find(d => d[0] === t) || [t, t])[1];

  let ulozeno = nacti();
  const polozky = new Map(); // klíč → { klic, nazev, popis, vybrano, souhrn (Strava), aktivita (data) }
  let stranka = 0, spojeno = null, podpisVyberu = "", mapa = null, vrstva = null, citacSouboru = 0, obnova = null;

  function nacti() { try { return JSON.parse(localStorage.getItem(KLIC)) || {}; } catch (e) { return {}; } }
  function uloz() { localStorage.setItem(KLIC, JSON.stringify(ulozeno)); }
  const adresaZpet = () => location.origin + location.pathname;
  const spanek = ms => new Promise(r => setTimeout(r, ms));

  // ---------- stavový řádek ----------
  function stav(text, chyba) { const s = $("stav"); s.textContent = text || ""; s.classList.toggle("chyba", !!chyba); }
  function stavOdkaz(pred, odkazText, href, za, chyba) {
    const s = $("stav"); s.textContent = pred; s.classList.toggle("chyba", !!chyba);
    const a = document.createElement("a"); a.href = href; a.target = "_blank"; a.rel = "noopener"; a.textContent = odkazText;
    s.append(a, za || "");
  }

  // ---------- přihlášení ke Stravě ----------
  async function tokenPost(param) {
    let r;
    try { r = await fetch(TOKEN, { method: "POST", body: new URLSearchParams(param) }); }
    catch (e) { throw new Error("Strava neodpovídá. Zkontroluj internet."); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) {
      const e = new Error(r.status === 400 || r.status === 401
        ? "Strava nepřijala klíče nebo přihlášení. Zkontroluj Client ID a Client Secret a připoj Stravu znovu."
        : "Přihlášení ke Stravě selhalo (chyba " + r.status + ").");
      e.odmitnuto = r.status === 400 || r.status === 401;
      throw e;
    }
    return j;
  }
  function ulozToken(j) {
    ulozeno.access = j.access_token; ulozeno.refresh = j.refresh_token; ulozeno.expiresAt = j.expires_at;
    if (j.athlete) ulozeno.jmeno = [j.athlete.firstname, j.athlete.lastname].filter(Boolean).join(" ");
    uloz();
  }

  function pripojit() {
    const id = $("clientId").value.trim(), tajne = $("clientSecret").value.trim();
    if (!/^\d+$/.test(id) || !tajne) { stav("Vyplň Client ID (číslo) a Client Secret ze strava.com/settings/api.", true); return; }
    ulozeno.clientId = id; ulozeno.clientSecret = tajne; uloz();
    const kontrola = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(STAV, kontrola); // ne sessionStorage: aplikace Strava může návrat otevřít v nové kartě
    const u = new URL("https://www.strava.com/oauth/authorize");
    u.search = new URLSearchParams({ client_id: id, redirect_uri: adresaZpet(), response_type: "code", approval_prompt: "auto", scope: OPRAVNENI, state: kontrola }).toString();
    location.assign(u.href);
  }

  // návrat ze Stravy: ?code=…&scope=…&state=…
  async function navrat() {
    const q = new URLSearchParams(location.search);
    if (!q.has("code") && !q.has("error")) return;
    history.replaceState(null, "", location.pathname);
    const ocekavany = localStorage.getItem(STAV);
    localStorage.removeItem(STAV);
    if (q.get("error")) { stav("Přístup ke Stravě nebyl povolen.", true); return; }
    if (!ocekavany || q.get("state") !== ocekavany) { stav("Odpověď Stravy nesedí s tímto prohlížečem. Připoj Stravu znovu.", true); return; }
    stav("Přihlašuji ke Stravě…");
    try {
      ulozToken(await tokenPost({ client_id: ulozeno.clientId, client_secret: ulozeno.clientSecret, code: q.get("code"), grant_type: "authorization_code" }));
      const povoleno = (q.get("scope") || "").split(",");
      if (!povoleno.includes("activity:write")) stav("Připojeno, ale bez povolení nahrávat aktivity. Spojenou aktivitu půjde jen stáhnout. Pro nahrávání připoj znovu a nech zaškrtnutá všechna oprávnění.", true);
      else if (!povoleno.includes("activity:read_all") && !povoleno.includes("activity:read")) stav("Připojeno, ale bez povolení číst aktivity. Připoj znovu a nech zaškrtnutá všechna oprávnění.", true);
      else stav("");
    } catch (e) { stav(e.message, true); }
  }

  async function token() {
    if (!ulozeno.access) throw new Error("Nejdřív připoj Stravu.");
    if (ulozeno.expiresAt - 120 > Date.now() / 1000) return ulozeno.access;
    if (!obnova) {
      obnova = tokenPost({ client_id: ulozeno.clientId, client_secret: ulozeno.clientSecret, grant_type: "refresh_token", refresh_token: ulozeno.refresh })
        .then(ulozToken)
        .catch(e => { if (e.odmitnuto) { odpojit(); e.message = "Přihlášení ke Stravě vypršelo. Připoj Stravu znovu."; } throw e; })
        .finally(() => { obnova = null; });
    }
    await obnova;
    return ulozeno.access;
  }

  async function api(cesta, volby) {
    const t = await token();
    let r;
    try { r = await fetch(API + cesta, Object.assign({}, volby, { headers: { Authorization: "Bearer " + t } })); }
    catch (e) { throw new Error("Strava neodpovídá. Zkontroluj internet."); }
    if (r.status === 429) throw new Error("Strava teď omezuje počet dotazů. Zkus to za 15 minut.");
    const j = await r.json().catch(() => null);
    if (r.status === 401) {
      const chybiPravo = j && JSON.stringify(j).includes("permission");
      if (!chybiPravo) odpojit();
      throw new Error(chybiPravo ? "Chybí oprávnění ve Stravě. Odpoj, připoj znovu a nech zaškrtnutá všechna oprávnění." : "Přihlášení ke Stravě vypršelo. Připoj Stravu znovu.");
    }
    if (!r.ok) { const e = new Error("Strava vrátila chybu " + r.status + "."); e.data = j; throw e; }
    return j;
  }

  function odpojit() {
    delete ulozeno.access; delete ulozeno.refresh; delete ulozeno.expiresAt; delete ulozeno.jmeno; uloz();
    for (const [k, p] of polozky) if (p.souhrn) polozky.delete(k);
    stranka = 0; $("seznam").textContent = "";
    zobrazStravu(); aktualizujTlacitko();
  }

  function zobrazStravu() {
    const pripojeno = !!ulozeno.access;
    $("nastaveni").classList.toggle("hidden", pripojeno);
    $("pripojeno").classList.toggle("hidden", !pripojeno);
    $("aktivityKarta").classList.toggle("hidden", !pripojeno);
    $("jmeno").textContent = ulozeno.jmeno || "Strava";
    $("clientId").value = ulozeno.clientId || "";
    $("clientSecret").value = ulozeno.clientSecret || "";
    $("navod").open = !ulozeno.clientId;
    $("nahrat").classList.toggle("hidden", !pripojeno);
    $("rucne").classList.toggle("hidden", pripojeno);
    if (pripojeno && stranka === 0) nactiAktivity();
  }

  // ---------- seznam aktivit ----------
  function datum(iso) {
    return new Date(iso).toLocaleString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function radek(p, nadrazeny, zakazano, poznamka) {
    const l = document.createElement("label"); l.className = "akt" + (zakazano ? " vypnuto" : "");
    const c = document.createElement("input"); c.type = "checkbox"; c.checked = p.vybrano; c.disabled = !!zakazano;
    c.addEventListener("change", () => { p.vybrano = c.checked; aktualizujTlacitko(); });
    const t = document.createElement("span"), n = document.createElement("b"), d = document.createElement("span");
    n.textContent = p.nazev; d.className = "muted small"; d.textContent = p.popis + (poznamka ? " · " + poznamka : "");
    t.append(n, d); l.append(c, t);
    p.prvek = l; p.checkbox = c;
    nadrazeny.append(l);
  }

  async function nactiAktivity() {
    const tl = $("starsi"); tl.disabled = true;
    stav("Načítám aktivity ze Stravy…");
    try {
      const seznam = await api("/athlete/activities?per_page=" + NA_STRANKU + "&page=" + (stranka + 1));
      stranka++;
      for (const a of seznam) {
        const klic = "s" + a.id;
        if (polozky.has(klic)) continue;
        const p = { klic, nazev: a.name, popis: [datum(a.start_date), druhText(a.sport_type || a.type), J.km(a.distance || 0), J.cas(a.moving_time || 0)].join(" · "), vybrano: false, souhrn: a };
        polozky.set(klic, p);
        radek(p, $("seznam"), a.manual, a.manual ? "ruční, bez záznamu" : "");
      }
      if (!seznam.length && stranka === 1) $("seznam").textContent = "Ve Stravě zatím nejsou žádné aktivity.";
      tl.classList.toggle("hidden", seznam.length < NA_STRANKU);
      stav("");
    } catch (e) { stav(e.message, true); }
    tl.disabled = false;
  }

  // ---------- soubory GPX a TCX ----------
  async function nactiSoubory(soubory) {
    const chyby = [];
    for (const f of soubory) {
      try {
        const a = J.nactiSoubor(await f.text(), f.name);
        const p = { klic: "f" + (++citacSouboru), nazev: a.nazev, popis: [datum(a.start), druhText(a.typ), J.km(a.vzdalenost), J.cas(a.pohyb), f.name].join(" · "), vybrano: true, aktivita: a };
        polozky.set(p.klic, p);
        radek(p, $("seznamSouboru"));
      } catch (e) { chyby.push(e.message); }
    }
    $("soubory").value = "";
    stav(chyby.join(" "), chyby.length > 0);
    aktualizujTlacitko();
  }

  // ---------- spojení ----------
  const vybrane = () => Array.from(polozky.values()).filter(p => p.vybrano);
  function aktualizujTlacitko() {
    const n = vybrane().length, b = $("spojit");
    b.disabled = n < 2;
    b.textContent = n < 2 ? "Spojit vybrané (vyber aspoň 2)" : "Spojit vybrané (" + n + ")";
  }

  async function spojit() {
    const vyber = vybrane();
    $("spojit").disabled = true;
    try {
      let i = 0;
      for (const p of vyber) {
        i++;
        if (p.aktivita) continue;
        stav("Stahuji data aktivity " + i + " z " + vyber.length + "…");
        const proudy = await api("/activities/" + p.souhrn.id + "/streams?keys=time,latlng,distance,altitude,heartrate,cadence,watts,temp&key_by_type=true");
        p.aktivita = J.zeStravy(p.souhrn, proudy);
      }
      spojeno = J.spoj(vyber.map(p => p.aktivita), { bezPrestavek: $("bezPrestavek").checked });
      const podpis = vyber.map(p => p.klic).sort().join(",");
      if (podpis !== podpisVyberu) { podpisVyberu = podpis; vychoziUdaje(); }
      stav("");
      vykresli();
    } catch (e) { stav(e.message, true); }
    aktualizujTlacitko();
  }

  function vychoziUdaje() {
    const prvni = spojeno.aktivity[0], sel = $("druh");
    sel.textContent = "";
    const druhy = DRUHY.slice();
    if (!druhy.some(d => d[0] === prvni.typ)) druhy.unshift([prvni.typ, prvni.typ]);
    for (const [hodnota, text] of druhy) { const o = document.createElement("option"); o.value = hodnota; o.textContent = text; sel.append(o); }
    sel.value = prvni.typ;
    $("nazev").value = prvni.nazev;
    $("popis").value = "Spojeno z " + spojeno.aktivity.length + " aktivit: " + spojeno.aktivity.map(a => a.nazev).join(" + ");
  }

  function vykresli() {
    const karta = $("vysledek"), s = spojeno.souhrn, tempo = J.ukazujeTempo($("druh").value);
    karta.classList.remove("hidden");
    // mapa: každá aktivita svou barvou, start a cíl
    const trasy = spojeno.aktivity.map(a => a.body.filter(p => p.lat !== null && p.lon !== null && p.lat !== undefined).map(p => [p.lat, p.lon]));
    const maGps = trasy.some(t => t.length > 1);
    $("mapa").classList.toggle("hidden", !maGps);
    $("bezGps").classList.toggle("hidden", maGps);
    if (maGps) {
      if (!mapa) {
        mapa = L.map("mapa", { zoomSnap: 0.5 });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>" }).addTo(mapa);
        vrstva = L.featureGroup().addTo(mapa);
      }
      vrstva.clearLayers();
      trasy.forEach((t, k) => { if (t.length > 1) L.polyline(t, { color: BARVY[k % BARVY.length], weight: 4, opacity: 0.9 }).addTo(vrstva); });
      const vse = trasy.flat();
      L.circleMarker(vse[0], { radius: 7, color: "#17191B", weight: 2, fillColor: "#3DDC84", fillOpacity: 1 }).bindTooltip("Start").addTo(vrstva);
      L.circleMarker(vse[vse.length - 1], { radius: 7, color: "#17191B", weight: 2, fillColor: "#FF4F4F", fillOpacity: 1 }).bindTooltip("Cíl").addTo(vrstva);
      mapa.invalidateSize();
      mapa.fitBounds(vrstva.getBounds(), { padding: [24, 24] });
    }
    // dlaždice se součty
    const d = $("dlazdice"); d.textContent = "";
    const dlazdice = [["Vzdálenost", J.km(s.vzdalenost)], ["Čas pohybu", J.cas(s.pohyb)], ["Celkový čas", J.cas(s.celkem)],
      tempo ? ["Tempo", J.tempo(s.tempo)] : ["Rychlost", J.rychlost(s.rychlost)], ["Stoupání", s.stoupani + " m"]];
    if (s.tep !== null) dlazdice.push(["Tep průměr / max", s.tep + " / " + Math.round(s.maxTep)]);
    for (const [k, v] of dlazdice) {
      const x = document.createElement("div"), a = document.createElement("span"), b = document.createElement("b");
      a.textContent = k; b.textContent = v; x.append(a, b); d.append(x);
    }
    // tabulka po aktivitách
    const tab = $("tabulka"); tab.textContent = "";
    const r = (bunky, tr) => { tr = tr || document.createElement("tr"); bunky.forEach(b => { const td = document.createElement(tab.rows.length ? "td" : "th"); if (b instanceof Node) td.append(b); else td.textContent = b; tr.append(td); }); tab.append(tr); return tr; };
    r(["Aktivita", "Vzdál.", "Pohyb", tempo ? "Tempo" : "Rychlost"]);
    spojeno.aktivity.forEach((a, k) => {
      const jm = document.createElement("span"), tecka = document.createElement("i"), cas = document.createElement("small");
      tecka.className = "tecka b" + (k % BARVY.length); cas.textContent = datum(a.start);
      jm.append(tecka, a.nazev, cas);
      r([jm, J.km(a.vzdalenost), J.cas(a.pohyb), tempo ? J.tempo(a.pohyb / (a.vzdalenost / 1000 || 1)) : J.rychlost(a.pohyb ? a.vzdalenost / a.pohyb * 3.6 : null)]);
    });
    r(["Celkem", J.km(s.vzdalenost), J.cas(s.pohyb), tempo ? J.tempo(s.tempo) : J.rychlost(s.rychlost)]).className = "celkem";
    // odkazy na původní aktivity (ty se mažou ručně, Strava API mazání nedovoluje)
    const ul = $("puvodni"); ul.textContent = "";
    for (const a of spojeno.aktivity) {
      if (!a.id) continue;
      const li = document.createElement("li"), odk = document.createElement("a");
      odk.href = "https://www.strava.com/activities/" + encodeURIComponent(a.id); odk.target = "_blank"; odk.rel = "noopener";
      odk.textContent = "Původní: " + a.nazev; li.append(odk); ul.append(li);
    }
  }

  // ---------- soubor TCX, stažení a nahrání ----------
  function souborTcx() {
    return J.tcx(spojeno, { typ: $("druh").value, nazev: $("nazev").value.trim() });
  }
  const jmenoSouboru = () => "spojena-aktivita-" + J.casIso(spojeno.body[0].t).slice(0, 10) + ".tcx";

  function stahnout() {
    const url = URL.createObjectURL(new Blob([souborTcx()], { type: "application/vnd.garmin.tcx+xml" }));
    const a = document.createElement("a"); a.href = url; a.download = jmenoSouboru();
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function gzip(text) {
    if (typeof CompressionStream === "undefined") return null;
    return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
  }

  function chybaNahrani(text) {
    const cisty = String(text).replace(/<[^>]*>/g, "").trim();
    if (/duplicate/i.test(text)) {
      const m = /activities\/(\d+)/.exec(text);
      const za = ". Stáhni si soubor TCX (záloha), v aplikaci Strava smaž původní aktivity a nahraj znovu.";
      if (m) stavOdkaz("Strava ji odmítla jako duplikát už nahrané aktivity ", "otevřít ji", "https://www.strava.com/activities/" + m[1], za, true);
      else stav("Strava ji odmítla jako duplikát už nahrané aktivity" + za, true);
    } else stav("Strava soubor odmítla: " + cisty, true);
  }

  async function nahrat() {
    const tl = $("nahrat"); tl.disabled = true;
    try {
      stav("Nahrávám na Stravu…");
      const text = souborTcx(), gz = await gzip(text), fd = new FormData();
      fd.append("file", gz || new Blob([text]), jmenoSouboru() + (gz ? ".gz" : ""));
      fd.append("data_type", gz ? "tcx.gz" : "tcx");
      fd.append("name", $("nazev").value.trim() || "Spojená aktivita");
      fd.append("description", $("popis").value.trim());
      fd.append("sport_type", $("druh").value);
      fd.append("external_id", "spojeni-" + Date.now() + ".tcx");
      let u;
      try { u = await api("/uploads", { method: "POST", body: fd }); }
      catch (e) { if (e.data && e.data.error) { chybaNahrani(e.data.error); return; } throw e; }
      for (let i = 0; i < 40; i++) {
        if (u.error) { chybaNahrani(u.error); return; }
        if (u.activity_id) {
          const zbyva = spojeno.aktivity.some(a => a.id) ? " Teď v aplikaci Strava smaž původní aktivity, ať nejsou dvakrát." : "";
          stavOdkaz("Hotovo, aktivita je na Stravě: ", "otevřít ve Stravě", "https://www.strava.com/activities/" + u.activity_id, "." + zbyva);
          return;
        }
        stav("Strava zpracovává soubor…");
        await spanek(1500);
        u = await api("/uploads/" + encodeURIComponent(u.id_str || u.id));
      }
      stav("Strava soubor pořád zpracovává. Za chvíli se podívej do aplikace Strava.");
    } catch (e) { stav(e.message, true); }
    finally { tl.disabled = false; }
  }

  // ---------- start ----------
  $("domena").textContent = location.hostname || "zkovacevicfilip-del.github.io";
  $("webAdresa").textContent = location.protocol === "file:" ? "https://zkovacevicfilip-del.github.io/test/spojit-aktivity/" : adresaZpet();
  if (location.protocol === "file:") { $("jenWeb").classList.remove("hidden"); $("pripojit").disabled = true; }
  $("pripojit").addEventListener("click", pripojit);
  $("odpojit").addEventListener("click", () => { odpojit(); stav("Odpojeno. Úplně zrušit přístup jde ve Stravě v Nastavení → Moje aplikace."); });
  $("starsi").addEventListener("click", nactiAktivity);
  $("soubory").addEventListener("change", e => nactiSoubory(Array.from(e.target.files)));
  $("spojit").addEventListener("click", spojit);
  $("bezPrestavek").addEventListener("change", () => { if (spojeno) spojit(); });
  $("druh").addEventListener("change", () => { if (spojeno) vykresli(); });
  $("stahnout").addEventListener("click", stahnout);
  $("nahrat").addEventListener("click", nahrat);
  aktualizujTlacitko();
  navrat().then(zobrazStravu);
})();
