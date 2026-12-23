/* Kontroly polí onboardingu wattCOUNTS: e-mail, pravidla hesla a kód z e-mailu.
   Stejná pravidla jsou v Supabase (Authentication, Sign In / Providers, Email): heslo aspoň 8 znaků,
   aspoň jedno písmeno a číslice (volba „Letters and digits“, rozhodnutí autora 14. 12. 2026). Supabase je zkontroluje znovu
   na serveru, tady jsou jen kvůli okamžité radě v telefonu. Kód má 8 číslic jako v Supabase (Email OTP length; šablona Confirm sign up s {{ .Token }}),
   nový jde poslat jednou za 60 sekund (výchozí limit Supabase). Testuje tests/ucet.js. */
(function (koren) {
  'use strict';
  const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
  const HESLO_MIN = 8;
  const PRAVIDLA = [
    { id: 'delka', splneno: (h) => Array.from(h).length >= HESLO_MIN },
    { id: 'pismena', splneno: (h) => /[A-Za-z]/.test(h) },
    { id: 'cislice', splneno: (h) => /[0-9]/.test(h) },
  ];
  const email = (s) => EMAIL.test(String(s).trim());
  const heslo = (h) => PRAVIDLA.every((p) => p.splneno(String(h)));
  const KOD_DELKA = 8;
  const kod = (s) => new RegExp(`^[0-9]{${KOD_DELKA}}$`).test(String(s));
  const jenCislice = (s) => String(s).replace(/[^0-9]/g, '').slice(0, KOD_DELKA);
  koren.wattifOvereni = { HESLO_MIN, KOD_DELKA, PRAVIDLA, ODPOCET_S: 60, email, heslo, kod, jenCislice };
})(typeof globalThis !== 'undefined' ? globalThis : this);
