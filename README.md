# 5 секунд — Аударма компрессиясы мен компенсациясы ойыны

Jackbox / Kahoot форматындағы нақты уақыттағы (real-time) аудиториялық веб-ойын. Бұл жоба **№11 дәрістің** барлық негізгі тармағын (компрессия түрлері мен шектері, сөйлеуді азайту, құрылымдық және семантикалық қайта құру, компенсация, RU → KZ және EN → KZ жұптары) тәжірибелік түрде бекітуге арналған.

- **Тікелей сайт (Vercel):** https://bes-sekund-oyyn.vercel.app
- **GitHub репозиторийі:** https://github.com/Azamaperdeev05/bes-sekund-oyyn

## Негізгі ерекшеліктері

- **Тіркеусіз кіру:** Firebase Anonymous Auth арқылы студенттер логин-пароль термей, тек 4 таңбалы бөлме кодын (немесе QR-кодты) және есімін енгізіп кіреді (2–10 ойыншы + 1 жүргізуші).
- **Синхронды таймер:** Барлық телефон мен проектор экранында уақыт Firebase `.info/serverTimeOffset` сервер уақыты бойынша дәл синхрондалады.
- **Live сөз есептегіш:** Қазақ, орыс және ағылшын әріптерін дәл есептейді; сөз лимитінен асқанда «Жіберу» түймесі қызыл түске ауысып бұғатталады.
- **2 ойыншыға арналған әділ режим:** Дәл 2 ойыншы ойнағанда 1–5 шкаласы бойынша бағалау және Жүргізуші таңдауы іске қосылады (үнемі 1:1 тең түсуді болдырмау үшін).
- **Автоматты номинациялар:** Финалда подиумнан бөлек «Ең ықшам аудармашы», «Найзағай» және «Көрермен көзайымы» атақтары беріледі.

## Ойын құрылымы (10–15 минут, 10 тапсырма)

| Раунд | Атауы | Механикасы | Уақыт | Силлабус байланысы |
| --- | --- | --- | --- | --- |
| **1** | **«Артығын кес!»** | 4 нұсқадан мінсіз компрессияны таңдау (4 сұрақ) | 15 сек | Компрессия түрлері мен шектері |
| **2** | **«Сығымда да жібер!»** | Макс. 7 сөзбен аудару + анонимді дауыс беру (4 сұрақ) | 30 сек | Құрылымдық және семантикалық қайта құру |
| **3** | **«Тікелей эфир: Компенсация»** | Идиома/штампты макс. 5 сөзге сыйдыру, x2 ұпай (2 сұрақ) | 25 сек | Сөйлеуді азайту және компенсациялау |

## Технологиялық стек

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, `lucide-react`, `qrcode.react`, `canvas-confetti`
- **Backend / Realtime:** Firebase Realtime Database + Firebase Anonymous Authentication
- **Тестілеу:** Vitest
- **Деплой:** GitHub + Vercel (Automatic Git Deployments)

## Firebase Realtime Database құрылымы

```json
{
  "rooms": {
    "KZ42": {
      "hostId": "uid_host",
      "status": "lobby | question | voting | reveal | podium",
      "round": 2,
      "questionIndex": 0,
      "flatIndex": 4,
      "timerEndsAt": 1764538800000,
      "players": {
        "uid_1": { "name": "Айгерім", "score": 320, "online": true }
      },
      "submissions": {
        "r2_q0": {
          "uid_1": { "text": "Бюджет бекітілмей, жоба басталмайды", "wordCount": 4 }
        }
      },
      "votes": {
        "r2_q0": {
          "uid_1": { "targetUid": "uid_2", "rating": 5 }
        }
      }
    }
  }
}
```

## Жергілікті іске қосу (Local Setup)

1. Репозиторийді клондаңыз:

```bash
git clone https://github.com/Azamaperdeev05/bes-sekund-oyyn.git
cd bes-sekund-oyyn
npm install
```

2. `.env.example` файлын негізге алып `.env.local` файлын жасаңыз:

```bash
cp .env.example .env.local
```

Ішіне Firebase жобасының конфигурациясын толтырыңыз:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_DATABASE_URL`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

3. Дамыту серверін немесе тестілерді іске қосыңыз:

```bash
npm run dev
npm test
npm run build
```

## Vercel арқылы автоматты деплой

Репозиторий Vercel жобасына GitHub интеграциясы арқылы байланыстырылған. `main` тармағына жасалған әрбір `git push` автоматты түрде жаңа өндірістік (Production) деплойды іске қосады. SPA бағыттауы үшін `vercel.json` конфигурациясы қосылған.
