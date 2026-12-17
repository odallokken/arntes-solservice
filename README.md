# ☀️ Arntes solservice

En liten, norsk webapp for **sted, dato, soloppgang, solnedgang, dagslys og solbane**.
Dette er en selvstendig, forenklet utgave av
[odallokken/solmelding](https://github.com/odallokken/solmelding), med historikken
bevart. Videre utvikling skjer i `odallokken/arntes-solservice`, ikke i originalen.

**Prøv appen:** [odallokken.github.io/arntes-solservice](https://odallokken.github.io/arntes-solservice/)

## Bruk

Appen starter med **dagens dagslys, soloppgang og solnedgang** for Oslo eller det
siste valgte stedet. Det mobiltilpassede hovedkortet i mørkeblått og gull kommer først, slik at
det viktigste er synlig uten å rulle forbi innstillinger.

Under kortet kan du velge dato med datofeltet, **←**, **→** eller **Til i dag**.
Skriv et stedsnavn og trykk **Søk**, eller bruk **Bruk min posisjon**.
Datoer fra 1900 til 2100 støttes. Mens du søker, beholdes det siste resultatet med
tydelig sted og dato. Ved feil vises en beskjed om hvilket sted resultatet gjelder.

Kortet viser dagslys i timer og minutter, avrundet til nærmeste minutt.
Solbanen er en illustrasjon mellom disse tidene, ikke solas målte høyde.
Prikken viser dagens sol når nåværende tidspunkt ligger mellom soloppgang og
solnedgang på valgt dato. Teksten under banen viser også om sola er oppe,
har gått ned eller ennå ikke har stått opp. Ved midnattssol og mørketid vises en egen forklaring,
henholdsvis 24 og 0 timer dagslys, uten oppdiktede soloppgangstider.

Den eksisterende, itererte NOAA-algoritmen er beholdt. Beregningene kjører lokalt
og trenger ikke nett når siden er lastet. Klokkeslett vises i **nettleserens
tidssone**, som er oppgitt under **Om soltidene**, ikke automatisk i stedets tidssone.
Tidene tar ikke hensyn til lokale hindringer eller skydekke og er ikke en værmelding.

Stedssøk bruker [Nominatim](https://nominatim.org/) og OpenStreetMap og trenger
nett. Søk sendes bare når du ber om det, ikke for hvert tastetrykk. **Bruk min posisjon**
krever nettleserens tillatelse og vanligvis HTTPS eller localhost. Koordinatene
brukes lokalt og sendes ikke til en tjeneste for å hente stedsnavn.
Siste sted lagres i nettleserens localStorage; ingen konto eller backend brukes.

## Utvikling

Krever Node.js 22.12 eller nyere. Ingen pakkeavhengigheter.

```sh
npm test
npm run build
```

Bygget ligger i `dist` og består kun av `index.html`, `styles.css`, `solar.js`
og `app.js`. Disse kan publiseres på en valgfri statisk webvert.
`netlify.toml` angir samme bygg og publiseringsmappe for Netlify.
GitHub Pages publiserer rotmappen på `main` automatisk; `.nojekyll` sørger for
at filene serveres som en statisk nettside uten Jekyll.
For lokal forhåndsvisning kan `index.html` åpnes direkte i en nettleser;
bruk en lokal webserver for posisjonsfunksjonen.

Terreng, kart/3D, Solhjørnet, lyd, quiz, backgammon, poengbackend og tilhørende
data, biblioteker og tester er fjernet. Ingen av disse funksjonene lastes i appen
eller kopieres til bygget.
