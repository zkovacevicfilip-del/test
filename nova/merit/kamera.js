/* Měřit: kamera telefonu, rozpoznání těla (MediaPipe jako pos.js) a pípnutí. Nic se nenahrává: každý snímek se hned změří
   v telefonu a zahodí. app.js volá funkce přes wattifKamera, testy je tak můžou nahradit. */
'use strict';
{
  const BASE = '/vendor/mediapipe/tasks-vision-0.10.14', MODEL = '/vendor/models/pose_landmarker_full.task';
  const STRANA = 960; // delší strana měřeného snímku v px, tělo se rozpoznává stejně dobře a obrys se stihne spočítat
  let nacitani = null, model = null, proud = null, beh = 0, zvuk = null, zamek = null, sviti = false;
  const platno = document.createElement('canvas');

  /** Načte rozpoznání těla (jednou, asi 15 MB). */
  function nacti() {
    nacitani ||= (async () => {
      const m = await import(`${BASE}/vision_bundle.js`);
      const soubory = await m.FilesetResolver.forVisionTasks(`${BASE}/wasm`);
      const volby = (delegate) => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'IMAGE', numPoses: 1 });
      model = await m.PoseLandmarker.createFromOptions(soubory, volby('GPU')).catch(() => m.PoseLandmarker.createFromOptions(soubory, volby('CPU')));
      platno.width = platno.height = 64;
      platno.getContext('2d', { willReadFrequently: true }).fillRect(0, 0, 64, 64);
      model.detect(platno); // první rozpoznání trvá déle, ať nezdrží začátek šlapání
    })().catch((e) => { nacitani = null; throw e; });
    return nacitani;
  }

  /** Pustí obraz ze zadní kamery do prvku video. Vrátí false, když mezitím přišlo zhasni(). */
  async function zapni(video) {
    const muj = ++beh;
    if (!proud?.active) { // proud skončí i tehdy, když si kameru vezme jiná aplikace
      const p = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } });
      if (muj !== beh) { for (const t of p.getTracks()) t.stop(); return false; }
      proud = p;
    }
    video.muted = true; video.playsInline = true;
    if (video.srcObject !== proud) video.srcObject = proud;
    await video.play();
    if (muj !== beh) return false;
    displej(true); // natáčení by se zhasnutím zastavilo
    return true;
  }
  function zhasni() {
    beh++;
    for (const t of proud?.getTracks() || []) t.stop();
    proud = null;
    displej(false);
  }

  /** Displej nesmí zhasnout (true), nebo zase smí (false). Po skrytí stránky prohlížeč zámek sám pustí, potom zavolat znovu. */
  function displej(ano) {
    sviti = ano;
    if (!ano) { zamek?.release().catch(() => {}); zamek = null; }
    else if (!zamek || zamek.released) navigator.wakeLock?.request('screen').then((z) => { if (sviti) zamek = z; else z.release(); }, () => {});
  }

  /** Aktuální snímek: { platno, sirka, vyska }. */
  function snimek(video) {
    const k = Math.min(1, STRANA / Math.max(video.videoWidth, video.videoHeight));
    const sirka = Math.round(video.videoWidth * k), vyska = Math.round(video.videoHeight * k);
    if (platno.width !== sirka || platno.height !== vyska) { platno.width = sirka; platno.height = vyska; }
    platno.getContext('2d', { willReadFrequently: true }).drawImage(video, 0, 0, sirka, vyska);
    return { platno, sirka, vyska };
  }
  /** Body těla na snímku v pixelech, nebo null. */
  function body({ platno: p, sirka, vyska }) {
    const b = model.detect(p).landmarks[0];
    return b ? b.map((q) => ({ x: q.x * sirka, y: q.y * vyska, v: q.visibility })) : null;
  }

  /** Pípnutí: telefon míří kamerou na kolo, takže na displej při jízdě není vidět. krat = 0 jen povolí zvuk (musí být z klepnutí). */
  function pip(krat = 0) {
    try {
      zvuk ||= new AudioContext();
      zvuk.resume();
      for (let i = 0; i < krat; i++) {
        const o = zvuk.createOscillator(), h = zvuk.createGain(), od = zvuk.currentTime + i * 0.35;
        o.type = 'square'; o.frequency.value = 1000; h.gain.value = 0.5;
        o.connect(h).connect(zvuk.destination); o.start(od); o.stop(od + 0.2);
      }
    } catch { /* bez zvuku se měří dál, čas je i na displeji */ }
  }

  window.wattifKamera = { nacti, zapni, zhasni, snimek, body, pip, displej };
}
