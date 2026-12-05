# Sub Engine Motion Boxing – pouze iPhone

Tahle verze zobrazuje 3D scénu i čte pohybové senzory na jednom iPhonu. Kouli ovládáš fyzickým pohybem telefonu v prostoru, podobně jako při pohybovém ovládání ve Wii Sports Boxing.

## Jak ovládání funguje

- Používá se pouze lineární akcelerometr přes `devicemotion` a `event.acceleration`.
- Nepoužívá se `deviceorientation`, náklon telefonu ani gyroskop.
- Pohyb doleva/doprava se čte z osy X akcelerometru.
- Pohyb směrem k sobě/od sebe se čte z osy Z akcelerometru (drž iPhone displejem k sobě).
- Malé hodnoty se filtrují, aby koule nereagovala na běžný šum senzoru.
- Koule má krátkou setrvačnost a postupně zpomaluje.
- Tlačítko **Reset koule** vrátí kouli doprostřed.

**Důležité omezení:** Akcelerometr měří zrychlení, nikoliv absolutní polohu telefonu. Proto tato verze převádí pohybové impulzy na pohyb koule se setrvačností. Neumí přesně určit, kde se telefon v prostoru právě nachází, jako dedikovaný externí tracking systém.

## Co je v projektu

- Není potřeba počítač jako zobrazovací zařízení.
- Není potřeba Node.js, `npm install`, WebSocket ani vlastní server.
- 3D scéna stále používá Sub Engine a funkce `engine()`, `addGround()`, `createRemoteBall()` a `setRemoteBallPosition()`.
- Kód pohybových senzorů je v samostatném souboru `mobile.js`.
- Three.js se načítá z CDN `unpkg.com`, takže při prvním načtení je potřeba internet.

## Publikování na GitHub Pages

1. Nahraj obsah této složky přímo do kořene repozitáře (tak, aby `index.html` ležel v kořenové složce).
2. V repozitáři otevři **Settings → Pages**.
3. V části **Build and deployment** nastav **Deploy from a branch**.
4. Vyber větev `main` a složku `/(root)`, potom ulož.
5. Otevři zveřejněnou HTTPS adresu GitHub Pages.

GitHub Pages musí poskytovat stránku přes HTTPS, protože Safari povoluje pohybové senzory pouze v zabezpečeném kontextu.

## Spuštění na iPhonu

1. Otevři stránku v Safari.
2. Klepni na **Povolit akcelerometr**.
3. Potvrď žádost Safari o přístup k pohybovým senzorům.
4. Drž telefon displejem k sobě a pohybuj s ním doleva/doprava a směrem k sobě/od sebe.
5. **Reset koule** vrátí kouli do středu.

## Technické poznámky

- Používá se `DeviceMotionEvent` a událost `devicemotion`.
- Zdroj dat je `event.acceleration`, tedy zrychlení bez gravitační složky.
- Kód záměrně nečte `DeviceOrientationEvent`, `alpha`, `beta`, `gamma` ani gyroskopická data.
- Filtrování, mrtvá zóna, limit rychlosti a tření omezují šum a postupné ujíždění způsobené integrací zrychlení.
- Akcelerometr není plnohodnotný poziční tracker; pro přesné a dlouhodobé sledování pozice by byl potřeba jiný tracking systém.
