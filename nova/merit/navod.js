/* Návod ke změně na kole: název, video a pod ním kroky. Používá ho Měřit (app.js) a výkon ve 2 pozicích (../vykon/app.js). */
'use strict';
{
  const { t } = window.wattifJazyk, ZMENY = window.wattifZmeny;
  const NB = '\u00a0';

  /** Změna s texty. mm = o kolik je sedlo výš nebo níž, u ostatních změn null. */
  function zmena(id, mm) {
    const z = ZMENY.find((x) => x.id === id), h = { mm: `${mm ?? ''}${NB}mm` };
    return { ...z, posun: mm, nadpis: t(`n.${id}`, h), hotovo: t(`h.${id}`), kroky: z.kroky.map((k) => ({ ...k, text: t(k.text, h) })) };
  }

  const sipka = (akce, popis, d) => `<button type="button" class="kulate" data-akce="${akce}" aria-label="${popis}"><svg class="ikona" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg></button>`;
  const html = (z) => `<div class="video-okno"><video class="video" id="video" controls playsinline preload="none" poster="merit/video/${z.id}.jpg" aria-label="${t('e.video', { co: z.nadpis })}">
        <source src="merit/video/${z.id}.mp4" type="video/mp4"><source src="merit/video/${z.id}.webm" type="video/webm"></video></div>
      <div class="krok-radek">${sipka('video-zpet', t('e.predchoziKrok'), 'M14.5 5.5 8 12l6.5 6.5')}
        <p class="krok-text" id="krok-text" aria-live="polite"></p>
        ${sipka('video-dal', t('e.dalsiKrok'), 'M9.5 5.5 16 12l-6.5 6.5')}</div>`;

  let video = null, kroky = [], nacteno = null;
  // Malá rezerva: skok na začátek kapitoly může přistát o snímek dřív
  const krok = () => { let i = kroky.length - 1; while (i > 0 && video.currentTime < kroky[i].od - 0.1) i--; return i; };
  /** Rozběhne návod vložený do koren pomocí html(z). */
  function spust(koren, z) {
    const $ = (s) => koren.querySelector(s), v = $('#video'), el = $('#krok-text');
    video = v; kroky = z.kroky;
    const ukaz = () => {
      if (video !== v || !v.isConnected) return; // událost odcházejícího videa
      const i = krok();
      if (el.dataset.i === String(i)) return;
      el.dataset.i = i; el.textContent = kroky[i].text;
      $('[data-akce="video-zpet"]').disabled = i === 0; $('[data-akce="video-dal"]').disabled = i === kroky.length - 1;
    };
    for (const u of ['timeupdate', 'seeked']) v.addEventListener(u, ukaz);
    ukaz();
    nacteno = window.wattifVideo(v);
  }
  /** O krok dál (1) nebo zpátky (-1). */
  async function skoc(o) {
    await nacteno;
    if (!video.isConnected) return;
    video.currentTime = kroky[Math.min(kroky.length - 1, Math.max(0, krok() + o))].od; video.play().catch(() => {});
  }

  window.wattifNavod = { zmena, html, spust, skoc };
}
