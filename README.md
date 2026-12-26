# BATTLE ARENA ELITE

Brauzerda ishlaydigan 3D birinchi shaxsdan lazer-teg arena o‘yini. Raqiblar va sheriklar — sun’iy intellekt (AI).
**Onlayn multiplayer yo‘q.**

## Ishga tushirish
**Eng oson yo‘l:** `dist/index.html` faylini Chrome yoki Edge’da oching. Hech narsa o‘rnatish shart emas.

**Ishlab chiqish uchun** (Node.js 20+):

    node server.mjs          # http://localhost:5173 (o‘rnatishsiz ishlaydi)
    npm install              # faqat build uchun (esbuild)
    npm run build            # dist/index.html yaratadi
    npm run preview

**Telefonda:** kompyuter va telefon bitta Wi-Fi’da bo‘lsin, `node server.mjs` chiqargan manzilni telefonda oching,
MOBILE MODE tanlang va telefonni gorizontal tuting.

## O‘yin qoidalari
- Rejimlar: 1v1, 2v2, 3v3. Jamoalar: KOBALT (ko‘k), AMBER (to‘q sariq).
- Xaritalar: Sanoat bazasi, Cho‘l forposti, O‘rmon lageri.
- Raund 3 / 5 / 10 daqiqa; 1 raund yoki 3 raunddan eng yaxshisi.
- Nokaut = 1 ochko. Markaziy halqani 5 soniya yolg‘iz ushlash = 1 ochko.
- Maqsad ochko: 1v1 — 15, 2v2 — 20, 3v3 — 25.
- Qurilma: 20 impuls, quvvatlash 1.5 s. Tanaga 20, boshga 34.
- Qalqon: 3 s davomida zararni 80% kamaytiradi (12 s kutish). Tezlik: 4 s (14 s kutish).
- Qayta tug‘ilish: 3 s, so‘ng 2 s himoya.

## Boshqaruv
| Desktop | Amal |
|---|---|
| W A S D / sichqoncha | yurish / kamera |
| Chap / o‘ng tugma | impuls / nishon |
| Shift, Space, C | yugurish, sakrash, o‘tirish |
| Q, E, R | qalqon, tezlik, quvvatlash |
| Tab, Esc yoki P | hisob, pauza |

Mobil: chapda joystik, o‘ng tomonni surib kamera, tugmalar: IMPULS, NISHON, SAKRASH, O‘TIRISH, YUGURISH,
QALQON, TEZLIK, QUVVAT, HISOB, pauza.

## Tuzilma
    src/core        renderer (WebGL2), geometriya, matematika, o‘yin sikli, sozlamalar
    src/maps        uchta xarita va ularni quruvchi
    src/characters  protsedurali inson modeli va animatsiyalar
    src/player      harakat va to‘qnashuv
    src/gameplay    jang qoidalari, raundlar
    src/ai          yo‘l topish (A*) va bot xatti-harakati
    src/desktop, src/mobile   boshqaruv
    src/ui, src/audio, src/effects
    public/         kelajakdagi model/tekstura/audio fayllari uchun (hozir bo‘sh)

## Sinov
`npm test` (Playwright va Chrome kerak): 3 rejim × 3 xarita, menyular, klaviatura, sichqoncha,
uch xil ekran o‘lchamida ko‘p barmoqli sensor sinovi.

## Cheklovlar
- **Three.js va Vite ishlatilmagan**: yaratilgan muhitda paket o‘rnatish o‘chirilgan edi. Buning o‘rniga o‘z WebGL2 rendereri va esbuild.
- Personajlar va jihozlar **protsedurali** (kod bilan yasalgan); tashqi GLTF/GLB modellar yo‘q va yuklagich ham yo‘q. Fotorealistik emas.
- Ovozlar Web Audio bilan sintez qilingan, tekstura fayllari yo‘q (shader naqshlari).
- Ambient occlusion soddalashtirilgan (yerga yaqin soyalash).
- AI faqat yer sathida yuradi; platforma va zinalarga chiqmaydi.
- Onlayn rejim uchun asos bor: har bir o‘yinchi `intent` obyekti orqali boshqariladi (`src/player/actor.js`),
  uni tarmoqdan ham to‘ldirish mumkin. Haqiqiy onlayn uchun server, sinxronlash va zararni serverda hisoblash kerak.
- Real telefon va videokartada FPS o‘lchanmagan; sinovlar dasturiy rendererda o‘tgan. Sekin bo‘lsa LOW tanlang.
- Ba’zi ichki oynalarda (preview) sichqoncha qulflanmaydi: tugmani bosib turib suring yoki faylni to‘g‘ridan-to‘g‘ri oching.
