/* Jazyk nové aplikace wattCOUNTS: jeden pro registraci (ucet/) i všechny obrazovky, výchozí angličtina.
   Texty jsou v texty/<kod>.js, pro každý jazyk z vice/jazyky.js jeden soubor se stejnými klíči (hlídá tests/jazyky.js).
   Načítá se před obrazovkami, aby texty byly hotové dřív, než se cokoli vykreslí. Změna jazyka stránku načte znovu. */
(function () {
  'use strict';
  const J = window.wattifJazyky, KLIC = 'wattif.jazyk';
  const cti = (uloziste) => { try { return window[uloziste].getItem(KLIC); } catch (e) { return null; } };
  const jazyk = J.najdi(cti('sessionStorage')) || J.najdi(cti('localStorage')) || J.najdi('en');
  const { kod } = jazyk;
  // I výchozí volba se uloží: podle ní se otevřou Podmínky a části současné aplikace (legal.js, preklad.js)
  if (!cti('localStorage')) try { localStorage.setItem(KLIC, kod); } catch (e) { /* plné úložiště */ }
  document.documentElement.lang = kod;
  document.documentElement.dir = jazyk.smer || 'ltr';

  // document.write: jediný způsob, jak soubor podle zvoleného jazyka načíst dřív než odložené skripty obrazovek
  const ja = new URL(document.currentScript.src);
  document.write(`<script src="${new URL(`texty/${kod}.js${ja.search}`, ja).href}"></scr` + 'ipt>');

  /** Text podle klíče, {jmeno} se nahradí hodnotou z h. Hodnoty do HTML escapuje ten, kdo volá. */
  function t(klic, h) {
    const s = (window.wattifTexty || {})[klic];
    if (s === undefined) return klic;
    return h ? s.replace(/\{(\w+)\}/g, (cele, jmeno) => (jmeno in h ? h[jmeno] : cele)) : s;
  }

  // Čísla a data podle jazyka, vždy číslicemi 0 až 9 a gregoriánským kalendářem
  const MISTNI = `${kod}-u-ca-gregory-nu-latn`;
  const carka = new Intl.NumberFormat(MISTNI).formatToParts(1.5).find((x) => x.type === 'decimal').value;
  const zapis = (x) => String(x).replace('.', carka).replace('-', '−');
  const VZOR_PROCENT = new Intl.NumberFormat(MISTNI, { style: 'percent' }).format(0.01);
  /** „82 %“, anglicky „82%“, turecky „%82“; x je číslo nebo hotový text. */
  const procent = (x) => VZOR_PROCENT.replace('1', x);
  const vDen = (iso, tvar) => new Intl.DateTimeFormat(MISTNI, tvar).format(new Date(`${iso}T12:00:00`)).replace(/ /g, '\u00a0');
  // Finsky je „marrask.“ na úzký sloupec moc dlouhé, 30.11. je tam běžný zápis
  const datum = (iso, rok) => vDen(iso, { day: 'numeric', month: kod === 'fi' ? 'numeric' : 'short', ...(rok && { year: 'numeric' }) });
  const denVTydnu = (iso) => vDen(iso, { weekday: 'short' });

  /** Uloží jazyk a načte stránku znovu. Výběr jazyka má vlastní krok v historii, ten se nejdřív vrátí. */
  function zmen(novy) {
    try { localStorage.setItem(KLIC, novy); sessionStorage.removeItem(KLIC); } catch (e) {
      try { sessionStorage.setItem(KLIC, novy); } catch (x) { return; } // plné úložiště: platí do zavření aplikace
    }
    if (history.state && history.state.dialog) {
      window.addEventListener('popstate', () => location.reload(), { once: true });
      history.back();
    } else location.reload();
  }

  // Texty přímo v HTML: data-t je obsah, data-t-popis název pro čtečku
  document.addEventListener('DOMContentLoaded', () => {
    for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
    for (const el of document.querySelectorAll('[data-t-popis]')) el.setAttribute('aria-label', t(el.dataset.tPopis));
  });

  window.wattifJazyk = { kod, t, carka, zapis, procent, datum, denVTydnu, zmen };
})();
