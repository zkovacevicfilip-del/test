/* Video návodu se stáhne celé (asi 1 MB) a přehrává z paměti. Cloudflare u souborů neposílá jen část (hlavička Range, změřeno
   23. 12. 2026), takže by v něm nešlo skákat po krocích a Safari takové video nepřehraje vůbec. Když stažení selže nebo je
   stránka otevřená ze souboru, zůstane přímá adresa z <source>. Přehrávač má preload="none", aby ji mezitím nestahoval taky.
   Z paměti se načítá celé (auto): s "metadata" WebKit v Playwrightu videa kolem 520 kB nenačetl (změřeno 23. 12. 2026).
   Používá navrhy/nastaveni/, navrhy/mereni/ a navrhy/onboarding/. */
(function (koren) {
  'use strict';
  const adresy = {};
  koren.wattifVideo = async (video) => {
    if (location.protocol === 'file:') { video.preload = 'metadata'; return; }
    const zdroj = [...video.querySelectorAll('source')].find((s) => video.canPlayType(s.type));
    if (!zdroj) return;
    const kde = zdroj.src;
    adresy[kde] ||= fetch(kde).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(r.status)))).then((b) => URL.createObjectURL(b));
    try {
      const a = await adresy[kde], cas = video.currentTime, hraje = !video.paused;
      video.preload = 'auto';
      video.src = a;
      video.currentTime = cas;
      if (hraje) video.play().catch(() => {});
    } catch { delete adresy[kde]; video.preload = 'metadata'; }
  };
})(globalThis);
