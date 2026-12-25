// Náhražka Supabase Auth pro tests/ucet.js: jen to, co aplikace volá. Odpovědi (stavy, error_code, pořadí kontrol) jsou opsané
// ze skutečného serveru Supabase Auth spuštěného s nastavením projektu a s hlídačem databaze/ucty.sql (24. 12. 2026).
"use strict";
const { randomUUID, createHash } = require("crypto");
module.exports = async () => {
  const ucty = new Map(), relace = new Map(), kody = new Map(), toky = new Map(), nahrady = new Map();
  let emaily = 0;
  const chyba = (status, error_code) => ({ status, json: { code: status, error_code, msg: error_code } });
  const uzivatel = u => ({ id: u.id, email: u.email, user_metadata: u.data });
  const prihlas = u => {
    const access_token = "at-" + randomUUID(), refresh_token = "rt-" + randomUUID();
    relace.set(refresh_token, { u, access_token });
    return { status: 200, json: { access_token, refresh_token, token_type: "bearer", expires_in: 3600, user: uzivatel(u) } };
  };
  const podle = hlavicky => { const t = (hlavicky.authorization || "").replace("Bearer ", ""); return [...relace.entries()].find(([, r]) => r.access_token === t); };
  const silne = h => h.length >= 8 && /[a-z]/i.test(h) && /\d/.test(h);
  function posliKod(u, typ) {
    if (u.poslano && Date.now() - u.poslano < 60000) return chyba(429, "over_email_send_rate_limit");
    u.poslano = Date.now(); emaily++;
    kody.set(typ + u.email, String(Math.floor(1e7 + Math.random() * 9e7)));
    u.typ = typ;
    return { status: 200, json: {} };
  }
  const cesty = {
    "/signup"({ email, password }) {
      if (!silne(password)) return chyba(422, "weak_password");
      const u = ucty.get(email);
      if (u && u.potvrzeny) return { status: 200, json: { email } }; // neprozradí, že účet je, a nic nepošle
      if (u) return posliKod(u, "email"); // heslo toho, kdo přišel první, zůstane
      if (/\+/.test(email)) return chyba(403, "unknown"); // hlídač: stejná schránka pod jiným zápisem
      const novy = { id: randomUUID(), email, heslo: password, potvrzeny: false, data: {} };
      ucty.set(email, novy);
      return posliKod(novy, "email");
    },
    "/resend"({ email }) { const u = ucty.get(email); return u && !u.potvrzeny ? posliKod(u, "email") : { status: 200, json: {} }; },
    "/recover"({ email }) { const u = ucty.get(email); return u ? posliKod(u, "recovery") : { status: 200, json: {} }; },
    "/verify"({ email, token, type }) {
      if (kody.get(type + email) !== token) return chyba(403, "otp_expired");
      kody.delete(type + email); ucty.get(email).potvrzeny = true;
      return prihlas(ucty.get(email));
    },
    "/token?grant_type=password"({ email, password }) {
      const u = ucty.get(email);
      if (!u || u.heslo !== password) return chyba(400, "invalid_credentials");
      return u.potvrzeny ? prihlas(u) : chyba(400, "email_not_confirmed");
    },
    "/token?grant_type=refresh_token"({ refresh_token }) {
      // Už použitý klíč platí dál, dokud se nepoužije jeho náhrada: druhá karta nebo odpověď ztracená cestou nikoho neodhlásí
      const nahrada = nahrady.get(refresh_token), n = relace.get(nahrada);
      if (n) return { status: 200, json: { access_token: n.access_token, refresh_token: nahrada, token_type: "bearer", expires_in: 3600, user: uzivatel(n.u) } };
      const r = relace.get(refresh_token);
      if (!r) return chyba(400, "refresh_token_not_found");
      relace.delete(refresh_token);
      const o = prihlas(r.u); nahrady.set(refresh_token, o.json.refresh_token); return o;
    },
    "/token?grant_type=pkce"({ auth_code, code_verifier }) {
      const t = toky.get(auth_code);
      if (!t) return chyba(404, "flow_state_not_found");
      if (createHash("sha256").update(code_verifier).digest("base64url") !== t.vyzva) return chyba(400, "bad_code_verifier");
      toky.delete(auth_code);
      return prihlas(t.u);
    },
    "/logout?scope=local"(d, r) { if (!r) return chyba(403, "session_not_found"); relace.delete(r[0]); return { status: 204, json: null }; },
    "/user"(d, r, metoda) {
      if (!r) return chyba(403, "session_not_found");
      const u = r[1].u;
      if (metoda === "PUT" && d.password !== undefined) {
        if (!silne(d.password)) return chyba(422, "weak_password");
        if (d.password === u.heslo) return chyba(422, "same_password");
        u.heslo = d.password;
        for (const [k, x] of relace) if (x.u === u && k !== r[0]) relace.delete(k); // ostatní přihlášení končí
      }
      if (metoda === "PUT" && d.data) Object.assign(u.data, d.data);
      return { status: 200, json: uzivatel(u) };
    }
  };
  return {
    async odpovez({ metoda, cesta, hlavicky, telo }) {
      const d = telo ? JSON.parse(telo) : {}, r = podle(hlavicky);
      if (cesta === "/rest/v1/rpc/smazat_ucet") {
        if (!r) return { status: 401, json: { code: "42501" } };
        ucty.delete(r[1].u.email);
        for (const [k, x] of relace) if (x.u === r[1].u) relace.delete(k);
        return { status: 204, json: null };
      }
      const c = cesta.replace("/auth/v1", "").replace(/\?redirect_to=.*/, "");
      if (!cesty[c]) return chyba(404, "not_found");
      if (!/^\/(verify|user|logout)|refresh_token|pkce/.test(c) && !(d.gotrue_meta_security || {}).captcha_token) return chyba(400, "captcha_failed");
      return cesty[c](d, r, metoda);
    },
    // Google: jezdec se u Googlu přihlásil, vrací se kód do aplikace
    googluSeLibi(email, vyzva) {
      let u = ucty.get(email);
      if (!u) { u = { id: randomUUID(), email, heslo: null, potvrzeny: true, data: {} }; ucty.set(email, u); }
      const kod = randomUUID(); toky.set(kod, { u, vyzva }); return kod;
    },
    kod: email => { const u = ucty.get(email); return u ? kody.get(u.typ + email) : null; },
    emailu: () => emaily,
    minutaUplynula(email) { const u = ucty.get(email); if (u) u.poslano = 0; },
    ucet: email => { const u = ucty.get(email); return u ? { potvrzeny: u.potvrzeny, podminky: u.data.podminky } : null; },
    zrusPrihlaseni(email) { for (const [k, x] of relace) if (x.u.email === email) relace.delete(k); },
    stop() { }
  };
};
