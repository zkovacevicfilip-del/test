/* Tmavý a světlý režim nové aplikace. Načítá se v <head> bez defer, aby se světlá volba nastavila dřív, než se stránka
   vykreslí (bez probliknutí tmavé). Volbu mění Více (vice/app.js), zůstává jen v telefonu. Barvy obou režimů jsou v CSS. */
'use strict';
window.wattifRezim = (() => {
  const KLIC = 'wattif.rezim', html = document.documentElement;
  const svetly = () => html.dataset.rezim === 'svetly';
  // Lišta prohlížeče má barvu pozadí, čte se z CSS (--bg)
  const obarviListu = () => document.querySelector('meta[name="theme-color"]').setAttribute('content', getComputedStyle(html).getPropertyValue('--bg').trim());
  function nastav(ano) {
    html.classList.add('meni-rezim');
    if (ano) html.dataset.rezim = 'svetly'; else delete html.dataset.rezim;
    obarviListu(); // čtení stylů zároveň přepočítá barvy, dokud jsou přechody vypnuté
    setTimeout(() => html.classList.remove('meni-rezim'), 1);
    try { localStorage.setItem(KLIC, ano ? 'svetly' : 'tmavy'); } catch (e) { /* bez úložiště platí do zavření */ }
  }
  try { if (localStorage.getItem(KLIC) === 'svetly') html.dataset.rezim = 'svetly'; } catch (e) { /* zůstane tmavý */ }
  document.addEventListener('DOMContentLoaded', obarviListu);
  return { svetly, nastav };
})();
