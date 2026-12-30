# Naap

**Don't pay until you both agree on the naap.**

Painters, tilers and carpenters charge by the square foot. Naap measures the rooms, compares quotes, follows the work, checks the bill, and lets the contractor agree or give his own size before the final payment.

![The hall on the landing page](docs/landing.jpg)

## Try it in 60 seconds

1. Run `python dev_server.py` and open http://localhost:8000. Nothing to install.
2. Press **Watch one job, start to end**. A guide walks through five steps and ends on the contractor's side.
3. Press **Start** to do your own: Naap asks one question at a time and gives an answer.
4. In **Work**, press **Make his link** and open it in a second window. Mark a coat there and the first window follows.
5. Ask **Inchi**, the robot: "abhi kitna paisa du?"

| Questions first | The bill | Contractor's dashboard |
|---|---|---|
| ![One question at a time](docs/start.jpg) | ![Ask, with the reason](docs/answer.jpg) | ![Money due and what needs him](docs/work.jpg) |

## For the person paying

| Step | What you get |
|---|---|
| **Rooms** | Say or type "hall 14 by 12, ek darwaza, do khidki", or measure a wall from a photo using a door, a window or an A4 sheet. Paint, tiles, false ceiling, waterproofing, skirting and wardrobes. Litres of paint and boxes of tiles |
| **Quotes** | Per sq ft of wall, per sq ft of carpet or one price: all compared on your measured area, with what each one leaves out |
| **Work** | Putty, primer and coats marked with photos. Extra work needs a yes first. A list of faults to fix before the last payment |
| **Bill** | Paste, type or photograph it. Naap says Pay, Ask or Hold, how much is clear, and which way of counting made it bigger |
| **Settle** | Each wall agreed or corrected by both. Pay in stages by UPI, he confirms each payment, and a slip you can print |

## For the contractor

`/work` is his dashboard: money due, sizes to answer, steps left, and a list of what needs him today. He can answer from that list, and send a new quote worked out from his own rates. His customer opens it with the same walls and sizes. No app and no login.

Everything is in English, Hinglish, Hindi, Marathi, Gujarati, Bengali, Tamil and Telugu. Each screen has its own short guide behind the **?** button, read aloud if you want. Every step goes into a record where each entry carries the code of the one before it.

## How it works

```mermaid
flowchart LR
  A[Rooms] --> C[Measuring rules]
  B[Bill: text or photo] --> C
  C --> D[Pay, Ask or Hold]
  D --> E[Contractor's link]
  E -->|yes or own size| C
```

The questions are in `web/js/start.js`, the contractor's dashboard in `web/js/work.js`, photo measuring in `web/js/photo.js` and the guides in `web/js/tour.js`. The words are in `web/js/i18n.js` and `web/js/lang/`.

The backend is Python with no packages: `naap/measure.py` (rules), `naap/bill.py` (bill reader), `naap/app.py` (API and roles), `naap/store.py` (storage). The browser runs the same rules in `web/js/measure.js` so the room answers while you type, and a test compares both on 400 random jobs. The walls in the app are drawn from scanned plaster by `web/js/wallart.js`; the landing mixes path-traced pictures of one hall, with the people at different work, in `web/js/hall.js`. Inchi (`web/js/inchi.js`) answers from fixed rules, not AI.

## Put it online

Import the repo in Vercel. No build settings are needed. Optional keys, on the server only:

| Key | What it turns on |
|---|---|
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Live updates, photos and payment confirmations between both people. Without them the link itself carries the job |
| `GEMINI_API_KEY` | Better reading of bill photos |

## What is real, and what is not yet

| Works now | Not yet |
|---|---|
| Area and money rules, 36 automated tests (`npm test`) | Tried by a real homeowner or contractor |
| Live link between two browsers | Slanted walls and odd-shaped rooms |
| Links that carry the job when there is no storage | Photo reading tested on real paper bills |
| Screens in eight languages | Every language checked by a native speaker |
| Measuring a wall from a photo, tested on our own rendered hall | The same on photos of real homes |

The sample home and bill are made up. Payments open your own UPI app; Naap never holds money and cannot see your bank. A record shows changes to an old step, but it cannot prove that a size typed by either person is true.

## How AI was used

We used Claude (Anthropic) to write much of the code and the words. The room pictures are our own Blender renders, not AI images. In the app, AI is only used to read a photo of a bill. It never decides an area or an amount.

Third-party parts are listed in [THIRD_PARTY.md](THIRD_PARTY.md).

**Team Mariners:** Aaradhya Jain, Aaditya Kore, Vivan Chheda, Vivaan Bhimani
