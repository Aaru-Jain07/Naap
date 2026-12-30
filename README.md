# Naap

**Don't pay until you both agree on the naap.**

Painters, tilers and carpenters charge by the square foot. Naap measures the rooms, compares quotes, follows the work, checks the bill, and lets the contractor agree or give his own size before the final payment.

![The hall on the landing page](docs/landing.jpg)

## Try it in 60 seconds

1. Run `python dev_server.py` and open http://localhost:8000. Nothing to install.
2. Press **Open a sample**. The bill says 980 sq ft, the rooms measure 886.
3. Go to **Work**, press **Make his link** and open it in a second window. That is what the contractor sees.
4. Say yes to one wall, give another size for the next, mark a step done and add a photo. The first window follows.
5. Ask **Inchi**, the robot: "abhi kitna paisa du?"

| The bill | Standing inside | On his phone |
|---|---|---|
| ![Ask, with the reason](docs/answer.jpg) | ![The room from inside](docs/inside.jpg) | ![Contractor page](docs/phone.jpg) |

## What it does

| Step | What you get |
|---|---|
| **Rooms** | Say or type "hall 14 by 12, height 10, ek darwaza, do khidki". Every wall drawn to scale, or stand inside the room. Paint, tiles, false ceiling, waterproofing, skirting and wardrobes. Litres of paint and boxes of tiles |
| **Quotes** | Per sq ft of wall, per sq ft of carpet or one price: all compared on your measured area, with what each one leaves out |
| **Work** | The contractor marks putty, primer and coats, with a photo before the next coat hides it. Extra work needs a yes first |
| **Bill** | Paste, type or photograph it. Naap says Pay, Ask or Hold, how much is clear, and where the extra came from: openings left in, ceiling added twice, one foot too high, floor × 3.5, coats counted as double, 10% for cut tiles |
| **Settle** | Each wall agreed or corrected by both. Pay in stages by UPI, he confirms each payment, and a slip you can print |

The contractor needs no app and no login. Everything is in English, Hindi and Marathi. Every step goes into a record where each entry carries the code of the one before it.

## How it works

```mermaid
flowchart LR
  A[Rooms] --> C[Measuring rules]
  B[Bill: text or photo] --> C
  C --> D[Pay, Ask or Hold]
  D --> E[Contractor's link]
  E -->|yes or own size| C
```

The backend is Python with no packages: `naap/measure.py` (rules), `naap/bill.py` (bill reader), `naap/app.py` (API and roles), `naap/store.py` (storage). The browser runs the same rules in `web/js/measure.js` so the room answers while you type, and a test compares both on 400 random jobs. The walls in the app are drawn from scanned plaster by `web/js/wallart.js`; the landing mixes two path-traced pictures of one hall in `web/js/hall.js`. Inchi (`web/js/inchi.js`) answers from fixed rules, not AI.

## Put it online

Import the repo in Vercel. No build settings are needed. Optional keys, on the server only:

| Key | What it turns on |
|---|---|
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Live updates, photos and payment confirmations between both people. Without them the link itself carries the job |
| `GEMINI_API_KEY` | Better reading of bill photos |

## What is real, and what is not yet

| Works now | Not yet |
|---|---|
| Area and money rules, 34 automated tests (`npm test`) | Tried by a real homeowner or contractor |
| Live link between two browsers | Slanted walls and odd-shaped rooms |
| Links that carry the job when there is no storage | Photo reading tested on real paper bills |
| English, Hindi and Marathi screens | Hindi and Marathi checked by a native speaker |

The sample home and bill are made up. Payments open your own UPI app; Naap never holds money and cannot see your bank. A record shows changes to an old step, but it cannot prove that a size typed by either person is true.

## How AI was used

We used Claude (Anthropic) to write much of the code and the words. The room pictures are our own Blender renders, not AI images. In the app, AI is only used to read a photo of a bill. It never decides an area or an amount.

Third-party parts are listed in [THIRD_PARTY.md](THIRD_PARTY.md).

**Team Mariners:** Aaradhya Jain, Aaditya Kore, Vivan Chheda, Vivaan Bhimani
