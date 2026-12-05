# Sub Engine Motion – pouze iPhone

Tahle verze zobrazuje 3D scénu i čte pohybové senzory na jednom iPhonu. Telefon nakláníš a modrá koule se pohybuje přímo na jeho displeji.

## Co je jinak oproti předchozí verzi

- Není potřeba počítač jako zobrazovací zařízení.
- Není potřeba Node.js, `npm install`, WebSocket ani vlastní server.
- Není potřeba nastavovat Windows Firewall, lokální IP adresu ani `mkcert`.
- 3D scéna stále používá tvůj Sub Engine a jeho funkce `engine()`, `addGround()`, `createRemoteBall()` a `setRemoteBallPosition()`.
- Kód pohybových senzorů je v samostatném souboru `mobile.js`.

**Důležité:** Safari dovoluje čtení pohybových senzorů pouze v zabezpečeném kontextu (HTTPS) a v iOS může vyžadovat potvrzení po klepnutí na tlačítko. Proto se soubory jednorázově umístí na statický HTTPS hosting. Na telefonu samotném pak běží celá 3D scéna i čtení senzorů. GitHub Pages umí statické soubory hostovat přes HTTPS.

## Soubory

- `index.html` – celá obrazovka aplikace a ovládací panel.
- `mobile.js` – žádost o oprávnění, kalibrace a čtení náklonu.
- `engine.js` – tvůj upravený 3D engine; v mobilní verzi může běžet i bez prvků pro ovládání myší.
- `config.js` – nastavení enginu.
- `style.css` – vzhled aplikace.
- `manifest.webmanifest`, `icon.svg` a PNG ikony – metadata a ikony pro přidání na plochu.
- `original/` – původní kopie souborů z projektu, pro jistotu.

## 1. Publikuj aplikaci přes GitHub Pages

Tohle je jednorázové nastavení. Není potřeba instalovat Git ani Node.js.

1. Rozbal ZIP do aplikace Soubory nebo na počítači.
2. Přihlas se na GitHub a vytvoř nový **Public repository**, například `sub-engine-motion`.
3. Nahraj do kořenové složky repozitáře soubory `index.html`, `mobile.js`, `engine.js`, `config.js`, `style.css`, `manifest.webmanifest`, `icon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` a `.nojekyll`. Složku `original` nahrávat nemusíš.
4. V repozitáři otevři **Settings → Pages**.
5. V části **Build and deployment** nastav **Deploy from a branch**.
6. Vyber větev `main` a složku `/ (root)`, potom ulož.
7. Po zveřejnění otevři adresu ve tvaru `https://TVUJ-UCET.github.io/sub-engine-motion/`.

GitHub Pages poskytuje HTTPS i pro běžnou adresu `github.io`. Pokud se stránka ještě nezobrazuje, zkontroluj stav publikování v Settings → Pages.

## 2. Spusť ovládání

1. Otevři zveřejněnou adresu v Safari na iPhonu.
2. Klepni na **Povolit pohyb**.
3. Safari může zobrazit žádost o přístup k pohybovým senzorům. Zvol povolení.
4. Lehce pohni telefonem. V panelu by se měly objevit hodnoty náklonu.
5. Drž telefon v poloze, která má být středem, a klepni na **Kalibrovat střed**.
6. Nakláněj telefon doleva, doprava, dopředu a dozadu. Koule se bude pohybovat na stejné obrazovce.

## 3. Přidej aplikaci na plochu iPhonu

1. V Safari otevři zveřejněnou stránku.
2. Klepni na tlačítko Sdílet.
3. Vyber **Přidat na plochu**.
4. Spusť aplikaci novou ikonou na ploše.

Při prvním spuštění aplikace znovu povol pohybové senzory, pokud se Safari zeptá.

## Jak funguje ovládání

- Náklon doleva/doprava se čte z `gamma` a ovládá osu X.
- Náklon dopředu/dozadu se čte z `beta` a ovládá osu Z.
- Kalibrace uloží aktuální orientaci jako střed.
- Přibližně 25° rozdílu od středu odpovídá plnému vychýlení koule.
- Engine pohyb koule vyhlazuje.

Jde o ovládání podle orientace telefonu, ne o přesné měření jeho absolutní polohy v prostoru. To je pro první fázi záměrně jednodušší a stabilnější.

## Když koule nereaguje

**Stránka se otevře, ale senzory nejdou zapnout**

- Zkontroluj, že adresa začíná `https://`.
- Klepni na tlačítko přímo v Safari nebo v aplikaci přidané na plochu. Žádost o oprávnění musí vzniknout po klepnutí.
- Zkontroluj, že jsi přístup k pohybu povolil.

**Hodnoty beta a gamma zůstávají jako pomlčka**

- Ověř, že používáš Safari na iPhonu a že stránka je přes HTTPS.
- Po povolení senzorů telefonem pomalu pohni.
- Zkus stránku obnovit a povolení zopakovat.

**Koule se po naklonění nehýbe**

- Nejprve počkej, až se zobrazí hodnoty náklonu.
- Potom stiskni `Kalibrovat střed`.
- Nakláněj telefon postupně a o něco výrazněji.

**Vidíš prázdnou nebo černou 3D scénu**

- Zkontroluj připojení k internetu. Verze projektu načítá Three.js z CDN `unpkg.com`.
- Zkus obnovit stránku.

## Technické poznámky

- Aplikace běží na iPhonu; hosting pouze doručí její statické soubory.
- V tomto prototypu není žádný vlastní backend a telefon neodesílá data do počítače.
- Knihovna Three.js se načítá z CDN, takže při načítání stránky je potřeba internetové připojení.
- Nepřidávej do veřejného repozitáře žádné privátní klíče, hesla ani osobní údaje.
