// Explanations of the EventIds from https://developer.viva.com/integration-reference/response-codes/
type EventTexts = Record<number, [de: string, en: string, it: string]>

const texts: EventTexts = {
  304: [
    'Die Bank hat die Zustimmung zu wiederkehrenden Zahlungen widerrufen.',
    'The bank revoked consent for recurring payments.',
    'La banca ha revocato il consenso ai pagamenti ricorrenti.'
  ],
  307: [
    'Die Anfrage an das Kartennetzwerk ist wegen einer Zeitüberschreitung oder Verbindungsstörung fehlgeschlagen.',
    'The request to the card network failed due to a timeout or connection error.',
    'La richiesta al circuito della carta non è riuscita per un timeout o un errore di connessione.'
  ],
  310: [
    'Die Autorisierungsanfrage war ungültig.',
    'The authorisation request failed validation.',
    'La richiesta di autorizzazione non ha superato la convalida.'
  ],
  317: [
    'Die Zahlung wurde wegen Einschränkungen des Kartennetzwerks abgelehnt.',
    'The payment was declined due to restrictions of the card scheme.',
    'Il pagamento è stato rifiutato per restrizioni del circuito della carta.'
  ],
  326: [
    'Die Bank hat abgelehnt, die Zahlung wurde aber trotzdem genehmigt.',
    'The bank declined, but the payment was approved anyway.',
    'La banca ha rifiutato, ma il pagamento è stato comunque approvato.'
  ],
  329: [
    'Der Name des Karteninhabers stimmt überein.',
    'The cardholder name matches.',
    'Il nome del titolare corrisponde.'
  ],
  330: [
    'Der Name des Karteninhabers stimmt nur teilweise überein.',
    'The cardholder name matches only partially.',
    'Il nome del titolare corrisponde solo in parte.'
  ],
  331: [
    'Der Name des Karteninhabers stimmt nicht überein.',
    'The cardholder name does not match.',
    'Il nome del titolare non corrisponde.'
  ],
  332: [
    'Der Name des Karteninhabers konnte nicht geprüft werden.',
    'The cardholder name could not be verified.',
    'Non è stato possibile verificare il nome del titolare.'
  ],
  2054: [
    'Für diese Karte oder Kartenart ist keine Zahlungsabwicklung eingerichtet.',
    'No payment route is set up for this card or card scheme.',
    'Non è configurato alcun instradamento per questa carta o questo circuito.'
  ],
  2061: [
    'Die Bestätigung bei der Bank wurde nicht abgeschlossen, zum Beispiel weil das Fenster geschlossen wurde.',
    'The bank confirmation was not completed, for example because the window was closed.',
    'La conferma della banca non è stata completata, ad esempio perché la finestra è stata chiusa.'
  ],
  2062: [
    'Die Bestätigung bei der Bank ist fehlgeschlagen, zum Beispiel wegen eines falschen Codes.',
    'The bank confirmation failed, for example because of a wrong code.',
    'La conferma della banca non è riuscita, ad esempio per un codice errato.'
  ],
  2101: [
    'Die Karte ist für diese Zahlung nicht zugelassen.',
    'The card is not allowed for this payment.',
    'La carta non è ammessa per questo pagamento.'
  ],
  2102: [
    'Die Karte wurde von den Sicherheitseinstellungen des Zahlungsanbieters blockiert.',
    "The card was blocked by the payment provider's security settings.",
    'La carta è stata bloccata dalle impostazioni di sicurezza del fornitore di pagamento.'
  ],
  2106: [
    'Die Karte ist wegen ihrer Prüfmethode (Unterschrift) nicht zugelassen.',
    'The card is not allowed because of its verification method (signature).',
    'La carta non è ammessa per il suo metodo di verifica (firma).'
  ],
  2107: [
    'Anonyme Prepaid-Karten und Karten von außerhalb des EWR werden nicht akzeptiert.',
    'Anonymous prepaid cards and cards issued outside the EEA are not accepted.',
    'Le carte prepagate anonime e le carte emesse fuori dallo SEE non sono accettate.'
  ],
  2108: [
    'Die Zahlung ist wegen einer Einschränkung bei der Abwicklung nicht zugelassen.',
    'The payment is not allowed due to an acquiring restriction.',
    "Il pagamento non è ammesso per una restrizione dell'acquirer."
  ],
  2118: [
    'Die Zahlung wurde wegen eines Limits oder einer Testregel abgelehnt.',
    'The payment was rejected due to a limit or a test rule.',
    'Il pagamento è stato rifiutato per un limite o una regola di test.'
  ],
  2119: [
    'Die Zahlung wurde von einer Sicherheitsregel abgelehnt.',
    'The payment was rejected by a security rule.',
    'Il pagamento è stato rifiutato da una regola di sicurezza.'
  ],
  3500: [
    'Das Zahlungsgerät wurde nicht gefunden.',
    'The payment device was not found.',
    'Il dispositivo di pagamento non è stato trovato.'
  ],
  6302: [
    'Die Verbindung zum Zahlungsanbieter ist fehlgeschlagen.',
    'The connection to the payment provider failed.',
    'La connessione al fornitore di pagamento non è riuscita.'
  ],
  6311: [
    'Der Zahlungsanbieter hat einen unerwarteten Status gemeldet.',
    'The payment provider returned an unexpected status.',
    'Il fornitore di pagamento ha restituito uno stato inatteso.'
  ],
  6614: [
    'Die Verbindung zum Kartennetzwerk wurde unterbrochen oder hat zu lange gedauert.',
    'The connection to the card network was interrupted or timed out.',
    'La connessione al circuito della carta è stata interrotta o è scaduta.'
  ],
  6624: [
    'Die Verbindung zum Kartennetzwerk wurde unterbrochen.',
    'The connection to the card network was interrupted.',
    'La connessione al circuito della carta è stata interrotta.'
  ],
  6650: [
    'Beim Zahlungsanbieter ist ein interner Verbindungsfehler aufgetreten.',
    'An internal communication error occurred at the payment provider.',
    'Si è verificato un errore di comunicazione interno presso il fornitore di pagamento.'
  ],
  7001: ['Die Zahlung ist fehlgeschlagen.', 'The payment failed.', 'Il pagamento non è riuscito.'],
  10001: [
    'Die Bank hat die Zahlung verhindert. Bitte wenden Sie sich an Ihre Bank.',
    'The bank prevented the payment. Please contact your bank.',
    'La banca ha impedito il pagamento. Contatta la tua banca.'
  ],
  10003: [
    'Die Bank hat eine Sicherheitsverletzung gemeldet.',
    'The bank reported a security violation.',
    'La banca ha segnalato una violazione di sicurezza.'
  ],
  10004: [
    'Die Karte ist als verloren oder gestohlen gemeldet.',
    'The card has been reported lost or stolen.',
    'La carta risulta smarrita o rubata.'
  ],
  10005: [
    'Die Bank hat die Zahlung ohne Angabe von Gründen abgelehnt.',
    'The bank declined the payment without giving a reason.',
    'La banca ha rifiutato il pagamento senza indicarne il motivo.'
  ],
  10006: [
    'Die Bank hat die Zahlung wegen eines Problems mit der Kartennummer abgelehnt.',
    'The bank declined the payment because of a problem with the card number.',
    'La banca ha rifiutato il pagamento per un problema con il numero della carta.'
  ],
  10007: [
    'Die Bank hat die Zahlung gestoppt, weil die Karte als betrügerisch markiert ist.',
    'The bank stopped the payment because the card is flagged as fraudulent.',
    'La banca ha bloccato il pagamento perché la carta è segnalata come fraudolenta.'
  ],
  10012: [
    'Die Kartendaten sind fehlerhaft.',
    'The card details are incorrect.',
    'I dati della carta non sono corretti.'
  ],
  10013: ['Der Betrag ist ungültig.', 'The amount is invalid.', "L'importo non è valido."],
  10014: [
    'Die Kartennummer ist falsch eingegeben oder existiert nicht.',
    'The card number was entered incorrectly or does not exist.',
    'Il numero della carta è errato o non esiste.'
  ],
  10015: [
    'Die kartenausgebende Bank existiert nicht.',
    'The card issuer does not exist.',
    "L'emittente della carta non esiste."
  ],
  10019: [
    'Die Autorisierung ist fehlgeschlagen. Bitte versuchen Sie es erneut.',
    'The authorisation failed. Please try again.',
    "L'autorizzazione non è riuscita. Riprova."
  ],
  10021: [
    'Die Zahlung wurde abgelehnt, weil keine Aktion erfolgt ist.',
    'The payment was declined because no action was taken.',
    'Il pagamento è stato rifiutato perché non è stata eseguita alcuna azione.'
  ],
  10030: [
    'Die Bank konnte die Zahlungsdaten nicht verarbeiten (Formatfehler).',
    'The bank could not process the payment details (format error).',
    'La banca non ha potuto elaborare i dati del pagamento (errore di formato).'
  ],
  10039: [
    'Die Karte gehört zu keinem Kreditkonto.',
    'The card is not linked to a credit account.',
    'La carta non è collegata a un conto di credito.'
  ],
  10041: [
    'Die Karte ist als verloren gemeldet.',
    'The card has been reported lost.',
    'La carta risulta smarrita.'
  ],
  10043: [
    'Die Karte ist als gestohlen gemeldet.',
    'The card has been reported stolen.',
    'La carta risulta rubata.'
  ],
  10046: ['Das Konto ist geschlossen.', 'The account is closed.', 'Il conto è chiuso.'],
  10051: [
    'Die Karte hat keine ausreichende Deckung.',
    'The card has insufficient funds.',
    'La carta non ha fondi sufficienti.'
  ],
  10052: [
    'Zu dieser Karte gibt es kein Girokonto.',
    'There is no checking account for this card.',
    'Non esiste un conto corrente per questa carta.'
  ],
  10053: [
    'Zu dieser Karte gibt es kein Sparkonto.',
    'There is no savings account for this card.',
    'Non esiste un conto di risparmio per questa carta.'
  ],
  10054: [
    'Die Karte ist abgelaufen oder das Ablaufdatum stimmt nicht.',
    'The card has expired or the expiry date is wrong.',
    'La carta è scaduta o la data di scadenza è errata.'
  ],
  10055: ['Die PIN ist falsch.', 'The PIN is incorrect.', 'Il PIN non è corretto.'],
  10057: [
    'Die Karte kann für diese Art von Zahlung nicht verwendet werden.',
    'The card cannot be used for this type of payment.',
    'La carta non può essere usata per questo tipo di pagamento.'
  ],
  10058: [
    'Die Karte kann für diese Art von Zahlung nicht verwendet werden.',
    'The card cannot be used for this type of payment.',
    'La carta non può essere usata per questo tipo di pagamento.'
  ],
  10059: [
    'Die Bank hat die Zahlung wegen Betrugsverdacht abgelehnt.',
    'The bank declined the payment because of suspected fraud.',
    'La banca ha rifiutato il pagamento per sospetta frode.'
  ],
  10061: [
    'Das Limit der Karte ist überschritten.',
    'The card limit has been exceeded.',
    'Il limite della carta è stato superato.'
  ],
  10062: [
    'Die Bank hat die Karte gesperrt.',
    'The bank has restricted the card.',
    'La banca ha limitato la carta.'
  ],
  10063: [
    'Die Bank hat ein Sicherheitsproblem festgestellt.',
    'The bank detected a security problem.',
    'La banca ha rilevato un problema di sicurezza.'
  ],
  10065: [
    'Die Bank verlangt eine zusätzliche Bestätigung (3-D Secure). Bitte versuchen Sie es erneut.',
    'The bank requires additional confirmation (3-D Secure). Please try again.',
    'La banca richiede una conferma aggiuntiva (3-D Secure). Riprova.'
  ],
  10070: [
    'Bitte wenden Sie sich an Ihre Bank.',
    'Please contact your bank.',
    'Contatta la tua banca.'
  ],
  10075: [
    'Die PIN wurde zu oft falsch eingegeben.',
    'The PIN was entered incorrectly too many times.',
    'Il PIN è stato inserito in modo errato troppe volte.'
  ],
  10076: [
    'Das Zielkonto ist ungültig oder existiert nicht.',
    'The destination account is invalid or does not exist.',
    'Il conto di destinazione non è valido o non esiste.'
  ],
  10077: [
    'Das Ausgangskonto ist ungültig oder existiert nicht.',
    'The source account is invalid or does not exist.',
    'Il conto di origine non è valido o non esiste.'
  ],
  10078: [
    'Die Karte ist gesperrt oder noch nicht aktiviert.',
    'The card is blocked or not yet activated.',
    'La carta è bloccata o non ancora attivata.'
  ],
  10079: [
    'Die Bank hat die Zahlung abgelehnt (Life Cycle).',
    'The bank declined the payment (life cycle).',
    'La banca ha rifiutato il pagamento (ciclo di vita).'
  ],
  10080: [
    'Die Zahlung hatte keine finanzielle Auswirkung.',
    'The payment had no financial impact.',
    'Il pagamento non ha avuto alcun effetto finanziario.'
  ],
  10081: [
    'Inländische Debitzahlungen sind für diese Karte nicht erlaubt.',
    'Domestic debit payments are not allowed for this card.',
    'I pagamenti di debito nazionali non sono consentiti per questa carta.'
  ],
  10083: [
    'Die Bank hat die Zahlung aus Sicherheitsgründen abgelehnt.',
    'The bank declined the payment for security reasons.',
    'La banca ha rifiutato il pagamento per motivi di sicurezza.'
  ],
  10084: [
    'Die Autorisierung ist nicht mehr gültig.',
    'The authorisation is no longer valid.',
    "L'autorizzazione non è più valida."
  ],
  10086: [
    'Die PIN konnte nicht geprüft werden.',
    'The PIN could not be verified.',
    'Non è stato possibile verificare il PIN.'
  ],
  10087: [
    'Diese Zahlung ist für die Karte oder das Konto nicht erlaubt.',
    'This payment is not allowed for the card or account.',
    'Questo pagamento non è consentito per la carta o il conto.'
  ],
  10088: [
    'Bei der Bank ist ein Verschlüsselungsfehler aufgetreten.',
    'A cryptographic error occurred at the bank.',
    'Si è verificato un errore crittografico presso la banca.'
  ],
  10089: [
    'Die PIN war falsch. Bitte versuchen Sie es erneut.',
    'The PIN was incorrect. Please try again.',
    'Il PIN non era corretto. Riprova.'
  ],
  10090: [
    'Die Bank führt gerade ihren Tagesabschluss durch. Bitte versuchen Sie es später erneut.',
    'The bank is running its end-of-day processing. Please try again later.',
    'La banca sta eseguendo la chiusura giornaliera. Riprova più tardi.'
  ],
  10091: [
    'Die Bank hat nicht geantwortet.',
    'The bank did not respond.',
    'La banca non ha risposto.'
  ],
  10093: [
    'Die Zahlung kann aus rechtlichen Gründen nicht durchgeführt werden.',
    'The payment cannot be completed for legal reasons.',
    'Il pagamento non può essere completato per motivi legali.'
  ],
  10094: [
    'Die Zahlung wurde doppelt übermittelt.',
    'The payment was submitted twice.',
    'Il pagamento è stato inviato due volte.'
  ],
  10096: [
    'Es ist ein vorübergehender Fehler aufgetreten.',
    'A temporary error occurred.',
    'Si è verificato un errore temporaneo.'
  ],
  10199: [
    'Die Bank hat eine leere Antwort geschickt.',
    'The bank sent an empty response.',
    'La banca ha inviato una risposta vuota.'
  ],
  10200: [
    'Es ist ein vorübergehender Fehler aufgetreten.',
    'A temporary error occurred.',
    'Si è verificato un errore temporaneo.'
  ],
  10201: [
    'Die Bank hat die Zahlung rückgängig gemacht.',
    'The bank reversed the payment.',
    'La banca ha stornato il pagamento.'
  ],
  10202: [
    'Die Bank hat nur einen Teilbetrag genehmigt.',
    'The bank approved only part of the amount.',
    "La banca ha approvato solo una parte dell'importo."
  ],
  10210: [
    'Die Prüfnummer (CVV) ist falsch.',
    'The security code (CVV) is incorrect.',
    'Il codice di sicurezza (CVV) non è corretto.'
  ],
  10211: [
    'Die Prüfung der Kartendaten (CVV oder Kartenprüfung) ist fehlgeschlagen.',
    'The card verification (CVV or card check) failed.',
    'La verifica della carta (CVV o controllo carta) non è riuscita.'
  ],
  10212: [
    'Die Karte ist gesperrt, weil sie noch nicht freigeschaltet wurde.',
    'The card is blocked because it has not been unblocked yet.',
    'La carta è bloccata perché non è ancora stata sbloccata.'
  ],
  10213: [
    'Der Karteninhaber hat die Zahlungen an diesen Händler widerrufen.',
    'The cardholder revoked payments to this merchant.',
    'Il titolare ha revocato i pagamenti a questo esercente.'
  ],
  10214: [
    'Die Prüfung der Daten ist fehlgeschlagen.',
    'The data verification failed.',
    'La verifica dei dati non è riuscita.'
  ],
  10215: [
    'Die Zahlung wurde aus Richtliniengründen abgelehnt.',
    'The payment was declined for policy reasons.',
    'Il pagamento è stato rifiutato per motivi di policy.'
  ],
  10216: [
    'Die Bank konnte kein Konto zu dieser Karte finden.',
    'The bank could not find an account for this card.',
    'La banca non ha trovato un conto per questa carta.'
  ],
  10221: [
    'Die Kartennummer gehört zu keiner bekannten Bank.',
    'The card number does not belong to a known issuer.',
    'Il numero della carta non appartiene a un emittente noto.'
  ],
  10222: [
    'Die Karte ist als verloren gemeldet.',
    'The card has been reported lost.',
    'La carta risulta smarrita.'
  ],
  10223: [
    'Die Karte ist als gestohlen gemeldet.',
    'The card has been reported stolen.',
    'La carta risulta rubata.'
  ],
  10224: [
    'Das Konto zu dieser Karte ist nicht aktiv.',
    'The account linked to this card is not active.',
    'Il conto collegato a questa carta non è attivo.'
  ],
  10225: [
    'Das Konto ist noch nicht aktiviert.',
    'The account is not yet activated.',
    'Il conto non è ancora attivato.'
  ],
  10226: [
    'Die Bank hat die Zahlung abgelehnt.',
    'The bank declined the payment.',
    'La banca ha rifiutato il pagamento.'
  ],
  10227: [
    'Die Zahlung wurde wegen Einschränkungen abgelehnt, die der Karteninhaber festgelegt hat.',
    'The payment was declined due to restrictions set by the cardholder.',
    'Il pagamento è stato rifiutato per restrizioni impostate dal titolare.'
  ],
  10300: [
    'Die Bank verlangt eine zusätzliche Bestätigung.',
    'The bank requires additional confirmation.',
    'La banca richiede una conferma aggiuntiva.'
  ],
  10301: [
    'Die Bank verlangt eine zusätzliche Bestätigung (3-D Secure). Bitte versuchen Sie es erneut.',
    'The bank requires additional confirmation (3-D Secure). Please try again.',
    'La banca richiede una conferma aggiuntiva (3-D Secure). Riprova.'
  ],
  10302: [
    'Die Bank verlangt eine zusätzliche Bestätigung.',
    'The bank requires additional confirmation.',
    'La banca richiede una conferma aggiuntiva.'
  ],
  10400: [
    'Die Bank verlangt eine Zahlung mit Chip.',
    'The bank requires a chip payment.',
    'La banca richiede un pagamento con chip.'
  ],
  10401: [
    'Die Bank ist nicht erreichbar.',
    'The bank is not available.',
    'La banca non è raggiungibile.'
  ],
  10500: [
    'Ein Aufschlag ist für diese Karte nicht erlaubt.',
    'A surcharge is not permitted for this card.',
    'Un sovrapprezzo non è consentito per questa carta.'
  ],
  12005: [
    'Die Bestätigung bei der Bank (3-D Secure) ist fehlgeschlagen, wurde abgebrochen oder hat zu lange gedauert.',
    'The bank confirmation (3-D Secure) failed, was cancelled or timed out.',
    'La conferma della banca (3-D Secure) non è riuscita, è stata annullata o è scaduta.'
  ],
  18202: [
    'Die Stornierung mit Cartes Bancaires ist fehlgeschlagen.',
    'The void with Cartes Bancaires failed.',
    "L'annullamento con Cartes Bancaires non è riuscito."
  ],
  100918: [
    'Die Payconiq-Zahlung ist abgelaufen.',
    'The Payconiq payment expired.',
    'Il pagamento Payconiq è scaduto.'
  ],
  100919: [
    'Die Payconiq-Zahlung wurde abgebrochen.',
    'The Payconiq payment was cancelled.',
    'Il pagamento Payconiq è stato annullato.'
  ],
  101003: [
    'Die Zahlungsart wurde nicht erkannt.',
    'The payment method was not recognised.',
    'Il metodo di pagamento non è stato riconosciuto.'
  ],
  101004: [
    'Die Anfrage an die Zahlungsart ist fehlgeschlagen.',
    'The request to the payment method failed.',
    'La richiesta al metodo di pagamento non è riuscita.'
  ],
  101407: [
    'Die Klarna-Zahlung wurde abgebrochen.',
    'The Klarna payment was cancelled.',
    'Il pagamento Klarna è stato annullato.'
  ],
  116500: [
    'Bei der Währungsumrechnung ist ein Fehler aufgetreten.',
    'An error occurred during currency conversion.',
    'Si è verificato un errore durante la conversione di valuta.'
  ]
}

const localeIndex: Record<string, number> = { de: 0, en: 1, it: 2 }

export function vivaEventText(eventId: string | null | undefined, locale: string): string {
  if (!eventId || !/^\d+$/.test(eventId)) {
    return ''
  }

  const entry = texts[Number(eventId)]

  return entry ? entry[localeIndex[locale] ?? 0] : ''
}

export const vivaEventIds = Object.keys(texts).map(Number)
