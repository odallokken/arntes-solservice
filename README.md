# ☀️ Arntes solservice

En enkel webapp som viser solstatistikk for valgfritt sted og dato i Norge.

**👉 Prøv den her: [odallokken.github.io/solmelding](https://odallokken.github.io/solmelding/)**

## Funksjoner

- **Dagslys i dag** (tt:mm:ss) for valgfritt sted og dato
- **Mer lys enn i går** (mm:ss)
- **Mer dagslys siden vintersolverv** (tt:mm:ss)
- **Sist like lyst** – hvilken dato hadde tilsvarende dagslys før solverv
- **Dager siden like lyst**
- **Klokkeslett** for demring, soloppgang, solnedgang og skumring
- **Merkedager** – banner vises når dagslyset passerer en halvtime-grense
- **Visuell solbane** over horisonten
- **🏙️ Nøyaktig sol der du bor** – ekte soltider for ett bestemt punkt, med bygninger, trær og terreng regnet inn (se under)
- **Sol-grafikk** av Arnte tegnet av Oda 10 år <3
- **Instagram-eksport** – last ned 1080×1920 px PNG med gjennomsiktig bakgrunn slik at det ev. kan legges oppå annet bilde
- Husker **siste posisjon** (localStorage)
- Grunnberegningene kjører **offline** (NOAA-algoritme). Kart, horisontberegning og felles backgammonpoeng trenger nett.

## Forsiden på mobil

Velg **sted og dato**, og trykk **Vis solmelding** eller **Min posisjon**.
Datopilene bytter én dag om gangen; **I dag** går tilbake til dagens dato.
Hovedkortet samler dagslys, soloppgang og solnedgang for valgt sted og dato.
Disse tidene gjelder uten lokale hindringer, i nettleserens tidssone.

- **Mer om dagen** åpner detaljstatistikk, demring, skumring og merkedager.
- **Nøyaktig sol der du bor** åpner kartet og høydeinnstillingene. Når beregningen
  er klar, vises direkte sol i et eget kort. **Se de beregnede soltidene** går
  direkte til resultatet; horisontgrafen og 3D kan åpnes ved behov.
- **Del solmeldingen** åpner nedlasting av mobilbildet.

Feltene starter lukket, også når terrengberegning er aktiv fra forrige besøk.
Å lukke kartfeltet slår ikke av beregningen eller endrer kartpinnen. Tastaturet
kan åpne og lukke feltene med Enter eller mellomrom, og fokus er tydelig markert.

## 🏙️ Nøyaktig sol der du bor

Vanlige soloppgangstider later som om du står på ei endeløs slette. Bor du i en bygate
stemmer det dårlig: sola kommer først når den klatrer over nabogården, og forsvinner
lenge før den «egentlig» går ned.

Denne funksjonen regner ut når sola faktisk treffer *ett bestemt punkt*:

1. Åpne **Nøyaktig sol der du bor**, slå på **Terreng + bygninger** og tillat posisjon i nettleseren. Kartet flytter
   pinnen til enhetens posisjon, også når et tidligere åpent kart gjenåpnes ved
   lasting av siden. Oppgitt posisjonsnøyaktighet vises under kartet; finjuster
   pinnen med et trykk og still inn høyden over bakken (gateplan, 2. etasje,
   takterrasse …). **Min posisjon i kartet** henter posisjonen på nytt.
   Uten posisjonstilgang beholdes kartpinnen, og du kan velge punktet manuelt.
   Panorering, zooming eller et manuelt trykk avbryter en ventende automatisk
   plassering, slik at et sent posisjonssvar ikke overstyrer valget ditt.
   Kartet kan zoomes ut til landsoversikt med **−**, og inn igjen med **+** eller
   musehjulet (zoomnivå 3–18).
2. Appen henter ca. 8 500 høydepunkter fra Kartverket og bygger en horisontprofil –
   én synsvinkel for hver av de 360 kompassretningene.
   - **Nærsonen (2–600 m)** hentes fra **DOM1**, Kartverkets digitale *overflatemodell*
     med 1 meters oppløsning. Den inneholder bygninger og trær, ikke bare bakken.
   - **Fjernsonen (0,6–30 km)** hentes fra **DTM1** (terrengmodell), og korrigeres for
     jordkrumning og refraksjon – på 15 km utgjør krumningen alene ca. 15 meter.
   - Rundt hver stråles høyeste treff gjøres en ekstra finsøking, slik at vi finner den
     *nære takkanten* og ikke bare et tilfeldig punkt midt på taket.
3. Sola sin bane skannes gjennom hele døgnet, og vi finner hvert tidsrom der den står
   over horisontprofilen i sin egen retning.

Resultatet er en liste over soltidsrom, hvor mye direkte sol du får til sammen, og et
panoramabilde av horisonten sett fra punktet ditt.

### Interaktive omgivelser i 3D

Etter beregningen kan du åpne **Se omgivelsene og sola i 3D**. Synspunktet følger
den valgte kartpinnen og høyden over bakken, ikke et fast demonstrasjonspunkt.
Dra med mus eller finger for å se rundt hele kompasset. Piltastene virker når
bildet har fokus; **Se mot nord** og **Se mot sola** gir rask orientering.
Tidslinjen viser solas beregnede plassering gjennom den valgte datoen, i samme
lokale tidssone som resten av appen.

Bygningsformer, inkludert gårdsrom, hentes fra OpenStreetMap i et avgrenset
nærområde. Kartverkets DOM1 og DTM1 gir overflate- og terrenghøyder. Tak gjengis
forenklet som flate flater. Hvis målte bygningshøyder mangler, brukes tilgjengelig
OSM-høyde eller etasjeantall; dette opplyses i visningen. Uten høydedata vises ikke
bygningen som om høyden var kjent.

Trær illustreres ved kartlagte enkelttrær og innen kartlagte skogarealer.
Trekroner og plasseringen av trær innen skogarealer er omtrentlige. **Manglende
kartlegging betyr at bygninger eller trær kan mangle i bildet.** Visningen er ikke
et foto, en detaljert fasademodell eller en registrering av dagens bladverk.
Terrengflaten er også grovere enn høydegrunnlaget som brukes til soltidsberegningen.

Den turkise horisontlinjen og solstatusen bruker den eksisterende horisontprofilen,
også for hindringer utenfor 3D-nærområdet. En dempet solmarkør viser den projiserte
posisjonen når sola er skjult. Solstatusen avgjøres **ikke** av de forenklede
3D-formene eller eventuelle illustrative skygger. Skydekke inngår ikke.

3D-data lastes bare når du åpner visningen. Siste nærområde beholdes i minnet i
inntil 15 minutter, slik at endring av klokkeslett ikke gir nye nettverkskall.
Rått OSM-kartgrunnlag for inntil tre punkter lagres lokalt i sju dager. Kartets
databasedato vises, med varsel hvis den er eldre enn 90 dager. Den offentlige
Overpass-tjenesten hos Private.coffee kan ligge etter dagens OSM-data og har
ingen tilgjengelighetsgaranti. Appen bytter ikke automatisk til andre tjenere
ved feil eller begrensninger; HTTP-feil gir minst ett minutts ventetid før nytt kall.
Kart- og høydekall avbrytes ved lukking eller bytte av punkt. Ved manglende data,
nettverksfeil eller en nettleser uten WebGL2 vises en feilmelding med ny prøveknapp;
soltidene og den vanlige horisontgrafen er fortsatt tilgjengelige.

Profilen mellomlagres, så samme punkt og høyde beregnes bare én gang.
Beregningen tar 5–10 sekunder første gang og dekker bare Norge.

**Merk at plasseringen betyr mye.** Står pinnen tett inntil en vegg får du naturlig nok
mindre sol – det er et helt riktig svar for akkurat det punktet, og et solhjørne er
nettopp et sted der veggen står nær. Vil du se hva som skjer lenger ut i gata eller
høyere opp i gården, flytt pinnen eller endre høyden.

## ⛱️ Solhjørnet-modus

Den store **⛱️ Solhjørnet**-knappen øverst på forsiden åpner en egen fullskjermvisning
med italiensk sommerstemning. Visningen bruker forsidens mørkeblå bakgrunn,
blå kort og gullfargede detaljer:

- **Ryddig mobilvisning** – solstatus og nedtelling kommer først. **Tilbake** og
  **Musikk** blir liggende øverst når du ruller. **Om soltidene** åpner
  beregningsgrunnlag, koordinater og kilder, mens **Dagens Italia** åpner dagens
  historie. Quizen og nonnaene er fortsatt lett tilgjengelige. Begge detaljfeltene
  starter lukket ved hvert besøk, og kan åpnes med tastatur.
- **Solstatus på knappen** – viser om sola er på hjørnet nå, hvor lenge den blir,
  eller hvor lenge det er til neste sol. En grønn linje tømmes gjennom soltiden;
  i skyggen fylles en blå linje de siste 24 timene før sola kommer. Lengre ventetid
  vises med tom linje og dato, ikke som om sola er rett rundt hjørnet.
  Teksten gir samme informasjon uten å være avhengig av farger.
  Bygningskart og horisont hentes automatisk i bakgrunnen og deles med
  fullskjermvisningen, uten å starte musikk eller endre kartpinnen.
  Under lasting eller nettverksfeil vises ingen oppdiktet solstatus; trykk på
  knappen for å prøve igjen ved feil. Dette er **beregnet sol, ikke værmelding**:
  skydekke inngår ikke.
- **Fast posisjon** – viser alltid soldata for **59.93413° N, 10.76767° Ø**,
  uavhengig av kartpinnen og lagret sted. Kartet og ditt valgte sted endres ikke.
  Beregningen er låst til **bakkeplan (1,7 m øyehøyde)**, uavhengig av høydeskyveren
  i kartet. Nedtellingen bruker bare horisonten for dette eksakte punktet og
  denne høyden, aldri en lagret profil fra en høyere etasje.
- **Uten nærliggende trær** – bare i Solhjørnet brukes DTM1 (bakken) utenfor
  kartlagte bygningsomriss, også i åpne bakgårder. Innenfor omrissene brukes
  DOM1 for å beholde bygningenes målte høyder; fjernt terreng beholdes.
  Det vanlige kartet og 3D-visningen inkluderer fortsatt trær.
  Punkt, bakkeplan og dato for bygningskartet vises i modusen.
- **Nedtelling** – står sola på hjørnet nå, telles det ned til den forsvinner. Ellers
  telles det ned til neste gang sola treffer, og appen søker framover dag for dag
  (inntil 200 dager) slik at den også finner svaret midt på vinteren.
- **Kalibrert solslutt** – observasjoner på stedet er registrert til ca.
  **18:55 den 10. september 2026** og **18:16 den 21. september 2026**,
  norsk tid (UTC+02:00). Fra og med 21. september brukes den nyeste observasjonen
  til å justere siste solslutt på **alle framtidige datoer, bare i Solhjørnet**,
  inntil en nyere observasjon erstatter den.
  Datoene 10.–20. september beholder den første kalibreringen; datoer før
  10. september er uendret. Hver korreksjon beregnes fra modellens ukorrigerte
  siste solslutt på sin egen referansedag. Den nye korreksjonen **erstatter**
  den gamle, og legges ikke oppå den. Avvikene beregnes på nytt når en
  høydeprofil lastes, uten å endre eller lagre korreksjoner i selve profilen.
  Solstartene flyttes ikke. Solperioder som blir helt avkortet, fjernes.
  Hvis modellen allerede slutter tidligere på referansedagen, legges det
  ikke til sol; da brukes modellens tider uten ekstra tidskorreksjon.
  Knappen, nedtellingen og dagens sum bruker de samme kalibrerte soltidene.
  Sluttiden merkes «ca.», og både datoer og klokkeslett følger norsk tid.
  Kalibreringen er knyttet til det faste punktet og 1,7 m høyde; den endrer
  ikke selve høydeprofilen, historiske datoer før observasjonen, det vanlige
  kartet, 3D-visningen eller andre lokasjoner. Dette er en enkel, foreløpig
  tidskorreksjon fra den nyeste observasjonen som gjelder for datoen, ikke
  en måling av hvilket hinder som skjuler sola eller en utledet årsmodell.
  Avviket kan endre seg med årstiden.
- **Horisonten** følger ferdig beregnet med nettsiden i `solhjornet-horizon.json`
  (omtrent 27 kB). Profilen bruker det samme kontrollerte høydegrunnlaget fra
  10. september 2026, ikke en forenklet eller flat horisont. Et førstegangsbesøk
  på Netlify trenger derfor ikke hente rundt 8 500 høydepunkter fra Kartverket,
  og er ikke avhengig av nettleserens gamle hurtiglager på GitHub Pages.
  Profil og bygningskart lastes parallelt fra samme nettside; punkt, høyde,
  bygningsversjon og alle 360 stråler kontrolleres før bruk. Langsom lasting
  avbrytes etter åtte sekunder med synlig feil og mulighet til å prøve igjen.
  Ingen soltid vises ved manglende eller feil data, og det startes ikke automatisk
  en tung ny beregning. Det vanlige kartet beholder sine egne beregninger og lager.
- **På denne dag** – en kort Italia-relatert historie med årstall og kildelenke.
  Kalenderen følger norsk dato (`Europe/Oslo`), også gjennom sommertid og skuddår.
  Historiene følger med appen i `italy-days.js`, uten et eksternt API ved hvert besøk.
  Alle 366 kalenderdatoer er dekket med fødselsdager og historiske hendelser.
  Oppføringene gjentas årlig. Fødselsdatoer og yrker bygger på Wikidata (CC0);
  utvalgte oppføringer er kontrollert mot Britannica og historiske oversikter.
  Tekstene er egenformulert på norsk, og hver oppføring lenker til sin kilde.
- **Italia-quiz** – én knapp som veksler mellom spørsmål og svar. Trykk for å snu
  kortet og se svaret; neste trykk snur til et nytt spørsmål. Du kan fortsette
  gjennom alle 60 spørsmål uten gjentakelser før en ny, tilfeldig stokket runde.
  Rekkefølgen stokkes også når du åpner modusen eller laster siden på nytt, og
  samme spørsmål vises ikke rett etter gjenåpning eller mellom to runder.
  Ved norsk midnatt starter en ny stokket runde uten å røpe svaret.
  Det fungerer også med Enter og mellomrom. Redusert bevegelse slår av
  snuanimasjonen.
- **Musikk** – «Nonnaenes kjøkkendans», en egen italienskinspirert melodi med
  mandolinaktige plukk, myk gitar og spretten bass. Instrumentene genereres med
  Web Audio; dette er ikke en innspilling av levende musikere. Ingen eksterne
  opptak, lydpakker eller lånte melodier brukes.

  Dansen har 40 takter i 6/8 ved 108 punkterte firedeler per minutt, omtrent
  44 sekunder før den gjentas. Intro, musikalske spørsmål og svar, små pauser og
  variasjoner erstatter den korte trekkspillsløyfen. Volumet er dempet, med myk
  inn- og utfading og uten vedvarende tamburin. Hele stykket rendres én gang og
  sløyfes av lydmotoren, uten tidtakere som kan forstyrre rytmen i bakgrunnen.
  Musikken er **av som standard** hver gang Solhjørnet åpnes, også ved gjenåpning.
  Den starter først når du trykker på **Musikk**, uavhengig av hvor lang tid
  horisontdataene tar, og kan slås av og på. Den stoppes når modusen lukkes.
  På iPhone aktiveres lydmotoren i selve trykket. Nettlesere med Audio Session API
  bruker `playback` for musikken i stedet for Web Audios vanlige omgivelseslyd;
  forrige lydtype gjenopprettes når musikken stoppes. Blokkert eller avbrutt
  avspilling gir en synlig beskjed og mulighet til å starte igjen, ikke en
  misvisende «Musikk på». Ved stille lyd: sjekk medievolum, lydløsmodus
  (særlig på eldre iOS) og om lyden sendes til Bluetooth.
- **To dansende nonnaer** krysser skjermen i takt med musikken. De er tegnet som
  ren SVG: sølvgrått hår samlet i nakkeknute, briller, svart enkekjole med forkle,
  gullringer og kors – den ene med kjevle, den andre med tresleiv. Hoppet følger
  musikkens tempo (0,556 s per hovedslag), og armer, bein, skjørt og hode har hver sin
  animasjon. Underveis kjefter de på hverandre og maser om mat og drikke
  i snakkebobler. De har sitt eget område under kortene, slik at tekst og knapper
  ikke dekkes til. **Trykk på en nonna** for å høre et italiensk utrop; boblen viser
  det hun sier. Nonnaen med kjevlen roper **«Mamma mia! Mangia, mangia!»**;
  nonnaen med tresleiven roper **«Ehi! Basta, basta!»**.
  De to godkjente, KI-genererte lydklippene følger med appen i `audio/`, slik at
  stemme og uttrykk er de samme på tvers av enheter. Ingen talesyntese, API-nøkkel
  eller ekstern taletjeneste trengs ved avspilling. Et nytt trykk starter nonnaens
  klipp fra begynnelsen og stopper et eventuelt pågående utrop, uten kø.
  Tale virker også når musikken er slått av, og stoppes når modusen lukkes.
  Figurene er knapper som kan brukes med tastatur. Ved redusert bevegelse vises
  de i ro, slik at det fortsatt er mulig å trykke på dem.
- **Italiensk landskap** – en egen SVG-illustrasjon med dempede blågrønne åser,
  sypresser og en villa med terrakottatak erstatter vinflasken og grønnsakene.
  Ingen eksterne bilder lastes ned.
- Lukkes med **← Tilbake** eller **Esc**.

### Skjult backgammonrom

Trykk fem ganger etter hverandre på **samme nonna** i Solhjørnet, og skriv
PIN-koden **0478**. Bytter du nonna eller trykker et annet sted, starter tellingen
på nytt. Tastaturaktivering med Enter eller mellomrom fungerer også.
Etter innlogging går både **← Tilbake**, telefonens tilbakeknapp og Esc
til **Oversikt** uten å forlate backgammon eller kreve PIN på nytt.
Luck-O-Meter lukkes, mens uferdige resultatregistreringer beholdes.
Den separate **Til Solservice**-knappen lukker både backgammon og eventuelt
Solhjørnet og viser forsiden. Før innlogging kan Esc fortsatt lukke PIN-skjermen.
Nettleseren husker innloggingen i **30 dager** fra godkjent PIN.
**Til Solservice** beholder innloggingen. **Logg ut** nederst i rommet
avslutter økten i denne nettleseren, ikke på andre enheter. Bruk den på
delte enheter. Musikk og tale stoppes når rommet åpnes.

**Direktelenke:** Legg til `/#backgammon` etter Netlify-domenet for å åpne
rommet direkte, uten å gå via Solhjørnet. Lenken kan deles eller lagres
som bokmerke; PIN-koden skal ikke være med i adressen. Den samme serverkontrollen
gjelder, og poeng vises først etter godkjent økt eller PIN. **Til Solservice**
fjerner `#backgammon` fra adressen. **← Tilbake** beholder direktelenken.

Poengtavlen starter med disse innbyrdes poengene (første spiller har vunnet
poengene mot den andre): Arnt–Ola **18**, Arnt–Ørjan **5**, Ørjan–Arnt **6**,
Ørjan–Ola **16**, Ola–Arnt **22**, Ola–Ørjan **4**. Den viser både totalpoeng
og begge sider av hvert oppgjør.

PIN-skjermen viser et brett med vanlig startoppstilling.
Rommet har fire visninger: **Oversikt**, **Registrer**, **Statistikk** og
**Historikk**. Oversikten viser klubbrating og startverdier først, deretter
**Registrer resultat** og totalpoeng. Den markerer ledelse
(og delt ledelse), og lar deg trykke på et innbyrdes oppgjør for å åpne den
tilhørende statistikken. Fanene kan betjenes med piltaster, Home og End.
Det mørkeblå/gylne grensesnittet bruker kompakte oppgjør og tydelig tallhierarki
inspirert av [FotMob](https://www.fotmob.com/) og
[KeepTheScore](https://keepthescore.com/), uten deres grafikk eller kode.

**Luck-O-Meter** under Oversikt er en leken ekstraseksjon: åpne den for å se
tre spillaktige målere telle opp til de faste flaksnivåene **Ørjan 110 %**,
**Arnt 35 %** og **Ola 6 %**. Over 90 % går fargen gradvis fra gull til rødt,
og måleren vibrerer svakt mens analysen pågår. Ved 110 % er måleren helt rød.
Vibrasjonen stopper når analysen er ferdig eller avbrytes.
Lukk og åpne seksjonen for en ny opptelling;
sluttverdiene er alltid de samme. Analysen tar omtrent 5,2 sekunder og bremser
mot slutten, med en egen kontrollfase for høye utslag.
Når målingen er ferdig, tones det opplastede bildet av Ørjan inn over 0,7 sekunder
i et eget bildevindu. Innfasingen starter først når bildet er lastet.
**Tilbake til måleren** eller Esc lukker bare bildet, ikke rommet.
Avbrutte målinger åpner ikke bildet. Bildet leveres som en komprimert lokal
JPEG (`orjan-luck.jpg`) uten beskjæring og lastes først når målingen startes.
Hvis bildet ikke kan lastes, lukk og åpne Luck-O-Meter for å prøve igjen.
Grensesnittet presenteres som en flaksanalyse, uten ekstra forklaringstekst eller
omstartsknapp. Verdiene er likevel faste, ikke vitenskapelig beregnet; funksjonen
påvirker verken poeng, statistikk eller resultatlyder.
Ved redusert bevegelse vises sluttverdiene og bildet med en gang, uten animasjon.
Opptellingen avsluttes når seksjonen, rommet eller visningen lukkes,
eller nettleserfanen skjules.

Trykk **Registrer resultat**, velg **Vinner**, **Motspiller** og seiertype,
og trykk **Legg til resultat**. Ratingen oppdateres automatisk når et resultat
med 1, 2 eller 3 poeng lagres; ingen partistart er nødvendig.
Bekreftelsen viser begge spillernes rating før og etter partiet og hvor mye hver av dem gikk opp eller ned.
Store valg for 1, 2 og 3 poeng gjør vanlig
registrering raskere; andre positive heltall kan skrives inn under
**Andre poeng**. Samleposter over 3 endrer bare poengtavlen, ikke ratingen.
Et uferdig resultat beholdes når du bytter fane.
Lagringsbekreftelse og lydkontroll er tilgjengelige uansett aktiv fane.
Under **Historikk** vises nye resultater med
norsk dato og klokkeslett fra serveren, uavhengig av klokken på telefonen.
Importerte resultater beholder sine opprinnelige tidspunkter.
**Angre siste registrering** fjerner den siste nye
registreringen, aldri startpoengene.

**Klubbrating** er en lokal, poengvektet Elo-variant, ikke offisiell
forbunds- eller FIBS-rating. Ved første godkjente åpning etter oppgraderingen
omregnes alle eksisterende serverpoeng én gang: 1500, pluss 4 per vunnet poeng,
minus 4 per tapt poeng. Både startpoeng og tidligere registreringer tas med,
men angrede registreringer teller ikke. Gamle summer blir ikke behandlet som
oppdiktede enkeltpartier. De opprinnelige poengene og tidspunktene beholdes.

Nye ratede partier bruker forventet vinnersjanse
`E = 1 / (1 + 10^((motspillers rating − egen rating) / 400))`.
Vinnerens økning er `32 × partipoeng × (1 − E)`; taperen mister nøyaktig
samme beløp. Begge verdiene hentes fra serveren rett før resultatet registreres,
aldri fra klienten eller en foreldet nettleservisning. Dette er rating ved
registrering, ikke ved det faktiske første kastet. Registrer partiene i
spillerekkefølge.
Ved lik rating overføres 16, 32 eller 48 for vanlig seier, gammon eller
backgammon. Ved 1600 mot 1400 får favoritten 7,69 ratingpoeng for en vanlig
seier, mens spilleren med lavest rating får 24,31 for samme type seier.
Taperen mister tilsvarende antall ratingpoeng.
Overføringen avrundes én gang til hundredeler og lagres som heltall i
hundredeler for å unngå avrundingsdrift mellom spillerne.

Seksjonen **Slik beregnes ratingen** forklarer startgrunnlag, motstanderens
styrke og poengvekting inne i appen. Senere importer og eldre klienter som
sender et historisk tidspunkt lagrer bare poeng; de endrer ikke ratingen.
Historikken skiller disse fra startgrunnlaget og viser ratingoverføring og
verdiene før registrering for nye partier. Angring reverserer også ratingbidraget
(4 per poeng for et gammelt grunnlagsresultat, faktisk overføring for et nytt
ratet parti). En angret registrering kan ikke gjenopprettes ved å sende samme ID igjen.

Serverdokumentet oppgraderes fra versjon 1 til 2 med betinget skriving;
API-et beholder resultatformat versjon 1 med egne ratingfelt. Samtidige
resultatinnsendinger behandles atomisk sammen med poengene. Ved skrivekonflikt
leses de nyeste ratingene før beregningen gjentas.
Gjentatt innsending etter nettverksfeil gir ikke dobbelt resultat eller rating.

**Spillerstatistikk** lar deg velge spiller og enten alle motspillere eller ett
oppgjør, for eksempel **Ola mot Arnt**. Tabellen viser vanlige seire (1 poeng),
gammons (2) og backgammons (3) i begge retninger, sammen med antall partier,
seire, tap, seiersandel og poeng i disse partiene. Hver registrering med 1–3
poeng regnes som ett parti, også tidligere registreringer og importerte resultater.
Hvert av de 71 startpoengene som ble notert før appen ble tatt i bruk,
regnes som én vanlig seier mot den opprinnelige
motspilleren i statistikken, siden den faktiske seiertypen er ukjent.
Registreringer over 3 poeng vises som **Andre poeng**, ikke som oppdiktede partier.
Alle poeng er fortsatt med i totalpoeng og innbyrdes poeng. Statistikken beregnes
fra serverens resultater og oppdateres ved lagring, angring, import og oppdatering.

Når **Arnt eller Ørjan** får registrert en seier, spilles ett tilfeldig klipp
fra de 16 opplastede MP3-filene i `audio/backgammon/`, på enheten som registrerte
resultatet. **Ola-seiere** velger tilfeldig mellom `bravo.mp3` og
`det_er_jaevlig_bra.mp3`. Disse er ikke med i utvalget for Arnt og Ørjan.
Utvalgene stokkes i runder: alle 16 klipp for Arnt/Ørjan brukes før noen
gjentas, og samme klipp spilles ikke rett etter seg selv ved rundeskifte.
Olas to klipp veksler, med tilfeldig første klipp. Arnt og Ørjan deler sin
runde. Bare lydrekkefølgen lagres lokalt på enheten, slik at den overlever
sideoppdatering; dette er ikke lokal lagring av poeng eller PIN.
En annen enhet har sin egen lydrekkefølge. Hvis nettleseren blokkerer denne
lagringen, beholdes rekkefølgen så lenge siden er åpen.
Lyden starter først etter serverens
bekreftelse, én gang per registrering (ikke per poeng). Import, oppdatering
og angring er stille.
**Stopp lyd**, lukking av rommet eller bytte til en annen fane stopper klippet.
Solhjørnets bakgrunnsmusikk forblir av. Hvis avspilling blokkeres eller mislykkes,
vises **Spill av lyd**; det prøver bare lyden igjen, uten å registrere flere poeng.

Poengene lagres **på serveren i Netlify Blobs**, ikke i nettleseren.
Alle enheter bruker samme tavle. Den hentes når økten eller PIN-koden godkjennes; trykk
**Oppdater poeng** for å hente endringer fra andre spillere mens rommet er åpent.
Samtidige registreringer overskriver ikke hverandre, og ny innsending etter en
nettverksfeil teller ikke samme registrering dobbelt. Angring kontrollerer at
registreringen fremdeles er den siste. Lagringsfeil vises uttrykkelig; det er
ingen automatisk tilbakegang til lokale poeng eller nullstilling av skadede data.

PIN-koden kontrolleres på serveren og lagres ikke i nettleseren av appen.
En tilfeldig øktnøkkel lagres i en `HttpOnly`-informasjonskapsel med `Secure`
på Netlify. Serveren lagrer kun en kontrollverdi og utløpstid sammen med tavlen,
ikke selve nøkkelen. En endret PIN gjør tidligere økter ugyldige.
Nettleseren må tillate informasjonskapsler for å bruke økten.
En firesifret, delt kode er **ikke sterk autentisering**. Ikke bruk rommet til
sensitive opplysninger. Funksjonen har en grense på 30 forespørsler per minutt
per IP/domene; vent et minutt hvis denne grensen nås.

#### Publisering på Netlify

Denne versjonens felles poengtavle krever Netlify; GitHub Pages kan ikke kjøre
serverfunksjonen. Den eksisterende Pages-adressen er ikke flyttet automatisk.

1. Koble `odallokken/solmelding` til en Netlify-side, og velg grenen med denne
   endringen. `netlify.toml` angir Node 22, `npm run build` og publiseringsmappen
   `dist`. Bruk Git-basert utrulling, ikke bare opplasting av statiske filer.
2. Sett miljøvariabelen **`SCORES_PIN`** til den avtalte firesifrede koden i
   Netlifys innstillinger, med tilgang for **Functions**. Koden må være en
   streng som beholder innledende null. Ikke legg den i klientkode eller Git.
3. Rull ut på nytt og åpne Netlify-adressen. Funksjonen på
   `/.netlify/functions/scores` oppretter startpoengene én gang ved første
   godkjente åpning. Blobs-tilgang håndteres automatisk av Netlify.
4. Registrer et resultat på én enhet og åpne/oppdater tavlen på en annen.
   Kontroller også at poengene beholdes etter en ny produksjonsutrulling før
   Netlify-adressen tas i bruk av alle spillerne.

Produksjonsdata ligger i den sideomfattende Blobs-lagringen **`backgammon`**,
nøkkel **`scoreboard`**, og overlever nye utrullinger på samme Netlify-side.
Forhåndsvisninger bruker egen lagring per utrulling og endrer ikke produksjon.
En ny Netlify-side har et nytt datasett. Ikke slett produksjonslageret; ta en
kopi av JSON-dokumentet før en eventuell flytting. Angrede registreringer
beholdes som markeringer i dokumentet slik at ny innsending ikke gjenoppretter dem.

#### Gamle poeng fra nettleseren

Startpoengene er allerede på serveren. Ekstra resultater fra den gamle versjonen
flyttes bare ved et uttrykkelig trykk på **Flytt gamle resultater → Importer
resultater**. Lokal lagring på samme nettadresse kan leses automatisk som et
importforslag, men endres eller slettes aldri. Import kan gjentas uten dobbeltelling.

GitHub Pages og Netlify har forskjellige nettadresser og kan ikke lese hverandres
nettleserlagring. For å hente en sikkerhetskopi: åpne den gamle Pages-siden i
nettleseren som har resultatene, og kjør følgende i utviklerkonsollen:

```js
const saved = localStorage.getItem('solmelding_backgammon_v1');
if (!saved) throw new Error('Ingen gamle resultater i denne nettleseren.');
const url = URL.createObjectURL(new Blob([saved], { type: 'application/json' }));
const link = document.createElement('a');
link.href = url;
link.download = 'backgammon-resultater.json';
link.click();
setTimeout(() => URL.revokeObjectURL(url), 1000);
```

Velg deretter filen under **Flytt gamle resultater** på Netlify-siden og trykk
**Importer resultater**. Registreringer med samme ID importeres bare én gang;
uavhengig registrerte kopier av samme kamp på ulike enheter må ikke importeres
begge steder. Ved avbrutt import kan resten prøves igjen.

### Bygningsgrunnlag for Solhjørnet

`solhjornet-buildings.json` inneholder 1 101 bygningsomriss med eventuelle
bakgårdshull innenfor et søkeområde på 650 m, rundt det faste punktet.
OSM-grunnlaget er datert **10. september 2026**. Filen lastes i bakgrunnen for
solstatusen på knappen og gjenbrukes når Solhjørnet åpnes.
Det gjøres ikke Overpass-kall fra Solhjørnet i nettleseren.

Omrissene er fra [OpenStreetMap-bidragsyterne](https://www.openstreetmap.org/copyright),
under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
Filen bevarer kilde-ID-er, dato, spørring, tjenesteadresse og lisens.
Kartleggingen er ikke en garanti for at alle bygninger finnes eller er riktig
plassert. DOM1 skiller heller ikke perfekt mellom tak og trær som overlapper
taket. Takoverheng, slike trær, kartfeil og alderen på høydedataene kan derfor
fortsatt påvirke resultatet. Tidene er modellberegninger, ikke observasjoner.
Kartgrunnlag eldre enn 90 dager merkes i visningen.

Oppdater omrissene med Node 18 eller nyere:

```powershell
node scripts\update-solhjornet-buildings.mjs 59.93413 10.76767
```

Skriptet gjør én avgrenset forespørsel til Overpass og bruker samme
polygonparser som 3D-visningen, men uten dens avstands-, størrelses- og
antallsbegrensninger. Ufullstendige polygoner eller tjenestefeil stopper
oppdateringen. Endrede omriss gir en ny versjon og dermed en ny horisontprofil.
Et manglende eller inkompatibelt bygningskart gir en synlig feil, aldri
automatisk tilbakefall til beregninger med trær.
Manglende høyder i nær- og mellomsonen avbryter beregningen, i stedet for å
utelate en mulig hindring og lagre en misvisende profil.

Etter oppdatering av bygningskartet må også den ferdige Solhjørnet-profilen
beregnes og publiseres sammen med kartet:

```powershell
node scripts\update-solhjornet-horizon.mjs
npm test
npm run build
```

Dette vedlikeholdsskriptet bruker nettleserens eksisterende horisontmotor og
Kartverkets høyde-API, med tidsavbrudd. Det skriver bare en ny profil etter
kontroll av punkt, høyde, bygningsversjon og kalibreringsgrunnlag. Skriptet
kjøres **ikke** ved hvert Netlify-bygg eller sidebesøk. En allerede målt, rå
profil kan importeres med `--from-profile PROFIL.json`; importer aldri en
testprofil eller en profil med manuelt justerte horisonthøyder. Den medfølgende
profilen er den tidligere verifiserte målingen, med opprinnelig måletid bevart.
Regresjonstesten låser denne profilens fingeravtrykk og referansetider. Ved en
tilsiktet ny måling må de nye verdiene kontrolleres faglig før testgrunnlaget
oppdateres; et testavvik er ikke i seg selv grunn til å endre forventningene.

## Nøyaktighet

Beregningene bruker [NOAA Solar Calculator](https://gml.noaa.gov/grad/solcalc/)-algoritmen.
Sola sin posisjon itereres fram til selve soloppgangs- og solnedgangstidspunktet, ikke
bare kl. 12 UT – uten den itereringen bommer man med opptil halvannet minutt vår og høst
på våre breddegrader. Tidene ligger innenfor det minuttet
[MET Norway (yr.no)](https://api.met.no/weatherapi/sunrise/3.0/documentation) oppgir,
testet for Oslo, Bergen, Kristiansand og Trondheim gjennom hele året.

Til refraksjon brukes Sæmundssons formel, som er kontinuerlig og gyldig helt ned til
horisonten – nettopp der hustak og åsrygger ligger.

De oppgitte soloppgangstidene følger den vanlige konvensjonen (sola sin øvre rand ved
0,833° under horisonten). Horisontmotoren regner i stedet ekte refraksjon ved den
faktiske høyden, så «første sol» kan avvike med et halvt minutt ved helt fri horisont.

## Bruk

**Publisert versjon:** [odallokken.github.io/solmelding](https://odallokken.github.io/solmelding/) –
serveres av GitHub Pages fra `main`, så hver push til `main` oppdaterer siden automatisk.

Alternativt kan du åpne `index.html` rett i en nettleser – ingen installasjon eller server
nødvendig. Behold `italy-days.js` i samme mappe for dagsfaktaene og `audio/` for nonnaenes utrop.
Kan lagres på hjemskjerm på iPhone e.l.
Solhjørnets bygningskart og den valgfrie 3D-visningen må åpnes via en webserver
(for eksempel den publiserte siden), ikke `file://`. 3D-visningen bruker
JavaScript-moduler og krever WebGL2. Kart- og høydedata krever nett.
Felles backgammonpoeng krever Netlify-oppsettet beskrevet over.

## Teknisk

- Ren HTML/CSS/JavaScript; Netlify-byggesteget kopierer bare offentlige filer
  til `dist` (ingen klientrammeverk). Den valgfrie 3D-visningen bruker lokalt
  medfølgende Three.js 0.186.0; resten av appen trenger ikke 3D-biblioteket.
- `surroundings-data.mjs` bygger geometrien fra kartlegging og høydedata;
  `surroundings-view.mjs` tegner og styrer første-personsvisningen.
- Three.js-filene i `vendor/three/` er hentet fra npm-pakken `three@0.186.0`.
  Den minifiserte kjernen er lagret som `three.core.js` for å samsvare med
  bibliotekets relative import. Lisensen følger med; ingen CDN brukes ved visning.
- Geokoding via [OSM Nominatim](https://nominatim.openstreetmap.org/)
- Høydedata via [Kartverkets høydedata-API](https://ws.geonorge.no/hoydedata/v1/) (DOM1 og DTM1)
- Avgrensede OSM-uttrekk via [Private.coffee Overpass](https://overpass.private.coffee/api/interpreter),
  bare ved åpning av 3D og uten API-nøkkel. Større bruk må avklares med tjenesteleverandøren.
- Kartbakgrunn via [Kartverkets WMTS-cache](https://kartverket.no/api-og-data/kartgrunnlag), tegnet i et eget lite kart uten kartbibliotek
- All solberegning skjer lokalt i nettleseren
- Backgammon: én Netlify Function og ett JSON-dokument i Netlify Blobs.
  `npm ci`, `npm test` og `npm run build` krever Node 22.12 eller nyere.
  Testene bruker SDK-et med en lokal testtransport for sterke lesinger og
  betingede skrivinger; de kobler ikke til produksjonsdata. SDK-ets lokale
  BlobsServer mangler ETag på lesinger og brukes derfor ikke til disse testene.

## Kreditering

- Solberegning: [NOAA Solar Calculator](https://gml.noaa.gov/grad/solcalc/)
- Høydedata og kart: [Kartverket](https://hoydedata.no/) (CC BY 4.0)
- Geokoding: [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/)
- Bygningsformer og kartlagt vegetasjon:
  [OpenStreetMap-bidragsytere](https://www.openstreetmap.org/copyright) (ODbL).
- 3D-rendering: [Three.js](https://threejs.org/), versjon 0.186.0 (MIT).
- Italia-kalender: [Wikidata](https://www.wikidata.org/) (CC0), Britannica og
  Wikipedia, med kildelenke ved hver oppføring. Faktagrunnlag hentet 9. september 2026.
- Nonnaenes stemmer: KI-genererte klipp laget med Resemble AIs
  [Chatterbox Multilingual-demo](https://huggingface.co/spaces/ResembleAI/Chatterbox-Multilingual-TTS)
  9. september 2026 og godkjent ved lytting. [Modellen](https://github.com/resemble-ai/chatterbox)
  er MIT-lisensiert. Klippene bruker demoens franske og spanske stemmepresett
  med italiensk tekst, uttrykksstyrke 1,5 og frø 42/123; de er ikke opptak av ekte nonnaer.
- Instagram: [@arntessolservice](https://www.instagram.com/arntessolservice/)
