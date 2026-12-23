// Stránka Zásad ochrany osobních údajů: správa vlastních dat ve výzkumné databázi
// (přístup a přenositelnost = stažení JSON, výmaz, odvolání souhlasu).
(() => {
  const $ = id => document.getElementById(id);
  const S = window.aeroShare; if (!S || !$("md-state")) return;
  const msg = t => { $("md-msg").textContent = t; };
  // texty podle jazyka stránky (soukromi.html česky, privacy.html anglicky)
  const T = document.documentElement.lang === "en" ? {
    loc: "en-GB", none: "not created yet",
    noId: "You have not consented to sharing from this device, so there is no data of yours in the research database.",
    on: at => "Consent to sharing is given (since " + at + "). Data is sent only when you tap Send anonymously (Odeslat anonymně) in the app.",
    off: "Consent to sharing is not given or has been withdrawn, nothing more is sent. You can download or delete data sent earlier.",
    subject: "wattCOUNTS – my data", body: id => "Hello,\nplease (fill in: send / delete / correct) my data.\nMy anonymous ID: " + id + "\n",
    missing: "This function is not switched on in the database yet. Please send an email with your anonymous ID and I will handle it by hand.",
    offline: "You are offline, try again later.", asleep: "The database is not responding. Try again later, or email me your anonymous ID and I will handle it by hand.", failed: (what, m) => what + " failed (" + m + ").",
    getting: "Downloading…", empty: "There is no data from this device in the research database.", got: n => "Records downloaded: " + n + ".", get: "Download",
    confirm: "Really delete all data sent from this device? This cannot be undone.", deleting: "Deleting…", deleted: n => "Done. Records deleted: " + n + ".", del: "Deletion",
    revoked: "Consent is withdrawn, nothing more will be sent. Withdrawal does not affect data sent earlier; you can delete it with the Delete my data button.",
    file: "wattcounts-my-data-"
  } : {
    loc: "cs-CZ", none: "zatím nevzniklo",
    noId: "Z tohoto zařízení jsi souhlas se sdílením neudělil(a), ve výzkumné databázi proto nejsou žádná tvoje data.",
    on: at => "Souhlas se sdílením je udělený (od " + at + "). Data se odesílají jen tehdy, když v aplikaci klepneš na Odeslat anonymně.",
    off: "Souhlas se sdílením není udělený nebo byl odvolán, nic dalšího se neodesílá. Dříve odeslaná data si můžeš stáhnout nebo smazat.",
    subject: "wattCOUNTS – moje data", body: id => "Dobrý den,\nprosím o (doplňte: zaslání / smazání / opravu) mých dat.\nMoje anonymní ID: " + id + "\n",
    missing: "Tahle funkce v databázi zatím není zapnutá. Napiš prosím e-mail s anonymním ID a vyřídím to ručně.",
    offline: "Jsi offline, zkus to později.", asleep: "Databáze teď neodpovídá. Zkus to později, nebo napiš e-mail s anonymním ID a vyřídím to ručně.", failed: (what, m) => what + " se nepovedlo (" + m + ").",
    getting: "Stahuji…", empty: "Ve výzkumné databázi nejsou žádná data z tohoto zařízení.", got: n => "Staženo záznamů: " + n + ".", get: "Stažení",
    confirm: "Opravdu smazat všechna data odeslaná z tohoto zařízení? Nejde to vrátit.", deleting: "Mažu…", deleted: n => "Hotovo. Smazaných záznamů: " + n + ".", del: "Smazání",
    revoked: "Souhlas je odvolaný, nic dalšího se neodešle. Odvolání nemá vliv na data odeslaná dříve, ta můžeš smazat tlačítkem Smazat moje data.",
    file: "wattcounts-moje-data-"
  };
  const when = iso => { try { return new Date(iso).toLocaleString(T.loc); } catch (e) { return iso; } };
  const today = () => new Date().toISOString().slice(0, 10);
  // po smazání v databázi označí uložené pozice jako neodeslané, aby šly případně poslat znovu
  const resetHistory = () => { try { const a = JSON.parse(localStorage.getItem("aero.pos.v1")); if (Array.isArray(a)) { a.forEach(r => { r.sentHash = null; }); localStorage.setItem("aero.pos.v1", JSON.stringify(a)); } } catch (e) { } };

  function render() {
    const id = S.deviceId(), c = S.consent();
    $("devid").textContent = id || T.none;
    $("md-state").textContent = !id ? T.noId : c ? T.on(when(c.at)) : T.off;
    $("md-get").disabled = !id; $("md-del").disabled = !id; $("md-revoke").disabled = !c;
    if (id) $("mail").href = "mailto:aeroanalysisapp@gmail.com?subject=" + encodeURIComponent(T.subject) + "&body=" + encodeURIComponent(T.body(id));
  }
  const fail = (e, what) => msg(e && e.missing ? T.missing : (navigator.onLine === false ? T.offline : e instanceof TypeError ? T.asleep : T.failed(what, e && e.message)));

  $("md-get").onclick = async () => {
    msg(T.getting);
    try {
      const rows = await S.getMyData();
      if (!rows.length) { msg(T.empty); return; }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ device_id: S.deviceId(), exported_at: new Date().toISOString(), records: rows }, null, 1)], { type: "application/json" }));
      a.download = T.file + today() + ".json"; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      msg(T.got(rows.length));
    } catch (e) { fail(e, T.get); }
  };
  $("md-del").onclick = async () => {
    if (!confirm(T.confirm)) return;
    msg(T.deleting);
    try { const n = await S.deleteMyData(); resetHistory(); msg(T.deleted(n)); }
    catch (e) { fail(e, T.del); }
  };
  $("md-revoke").onclick = () => {
    S.revoke(); render();
    msg(T.revoked);
  };
  render();
})();
