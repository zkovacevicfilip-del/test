// Stránka bez sítě v jazyce telefonu. Věty jsou stejné jako v aplikaci (nova/texty: spojeni, e.znovu), hlídá to tests/bezpecnost.js.
'use strict';
const TEXTY = {
  'en': ['Can’t connect. Check your internet and try again.', 'Try again'],
  'cs': ['Nejde se připojit. Zkontroluj internet a zkus to znovu.', 'Zkusit znovu'],
  'da': ['Der er ingen forbindelse. Tjek internettet, og prøv igen.', 'Prøv igen'],
  'de': ['Keine Verbindung. Prüfe dein Internet und versuch es noch einmal.', 'Noch einmal versuchen'],
  'es': ['No hay conexión. Comprueba tu internet e inténtalo de nuevo.', 'Reintentar'],
  'fi': ['Yhteyttä ei saada. Tarkista internet ja yritä uudelleen.', 'Yritä uudelleen'],
  'fr': ['Pas de connexion. Vérifie ton internet et réessaie.', 'Réessayer'],
  'hr': ['Nema veze. Provjeri internet i pokušaj ponovno.', 'Pokušaj ponovno'],
  'hu': ['Nem sikerült csatlakozni. Ellenőrizd az internetet, és próbáld újra.', 'Újra'],
  'it': ['Nessuna connessione. Controlla internet e riprova.', 'Riprova'],
  'nb': ['Får ikke kontakt. Sjekk internett og prøv igjen.', 'Prøv igjen'],
  'nl': ['Geen verbinding. Controleer je internet en probeer het opnieuw.', 'Opnieuw proberen'],
  'pl': ['Brak połączenia. Sprawdź internet i spróbuj ponownie.', 'Spróbuj ponownie'],
  'pt-BR': ['Sem conexão. Verifique a internet e tente de novo.', 'Tentar de novo'],
  'pt-PT': ['Sem ligação. Verifica a internet e tenta de novo.', 'Tentar de novo'],
  'ro': ['Conectarea nu a reușit. Verifică internetul și încearcă din nou.', 'Încearcă din nou'],
  'sk': ['Nedá sa pripojiť. Skontroluj internet a skús to znova.', 'Skúsiť znova'],
  'sl': ['Povezave ni. Preveri internet in poskusi znova.', 'Poskusi znova'],
  'sv': ['Det går inte att ansluta. Kontrollera internet och försök igen.', 'Försök igen'],
};
const kod = navigator.languages.map((z) => (TEXTY[z] ? z : Object.keys(TEXTY).find((k) => k.split('-')[0] === z.split('-')[0].replace(/^n[on]$/, 'nb')))).find(Boolean) || 'en';
document.documentElement.lang = kod;
[document.querySelector('p').textContent, document.querySelector('a').textContent] = TEXTY[kod];
