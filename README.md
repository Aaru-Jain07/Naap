# Naap

**Don't pay until you both agree on the naap.**

Painters and tilers charge by the square foot. Naap measures each wall, checks the bill, and lets the contractor agree or give his own size before the final payment.

![The landing: the door and window are marked because they were billed as wall](docs/landing.jpg)

## Try it in 60 seconds

1. Run `python dev_server.py` and open http://localhost:8000. Nothing to install.
2. Press **Open a sample**. The bill says 980 sq ft, the rooms measure 886.
3. Go to **Agree**, make the link and open it in a second window. That is what the contractor sees.
4. Say yes to one wall and give another size for the next. Watch the first window: agreed walls get painted.

| The answer | Agreeing | On his phone |
|---|---|---|
| ![Ask, with the reason](docs/answer.jpg) | ![A corrected wall](docs/agree.jpg) | ![Contractor page](docs/phone.jpg) |

## What it does

- **3D room** from length, width, height, doors and windows. Drag to turn it.
- **Bill check.** Paste, type or photograph the bill. Naap says Pay, Ask or Hold and shows how much is clear.
- **Where the extra came from.** Tests common ways of measuring: openings left in, ceiling added twice, one foot too high, floor × 3.5, two coats counted as double, 10% for cut tiles.
- **Contractor's link.** No app or login. He agrees or corrects each wall, in English, Hindi or Marathi.
- **Extra work** needs a yes from the other side.
- **Record** of every step. Each step carries the code of the one before it.
- **My jobs** keeps the sizes on your phone for next time.

## How it works

```mermaid
flowchart LR
  A[Rooms] --> C[Measuring rules]
  B[Bill: text or photo] --> C
  C --> D[Pay, Ask or Hold]
  D --> E[Contractor's link]
  E -->|yes or own size| C
```

The backend is Python with no packages: `naap/measure.py` (rules), `naap/bill.py` (bill reader), `naap/app.py` (API and roles), `naap/store.py` (storage). The browser runs the same rules in `web/js/measure.js` so the room answers while you type. A test compares both on 400 random jobs.

## Put it online

Import the repo in Vercel. No build settings are needed. Optional keys, on the server only:

| Key | What it turns on |
|---|---|
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Live updates between both people. Without them the link itself carries the job |
| `GEMINI_API_KEY` | Better reading of bill photos |

## What is real, and what is not yet

| Works now | Not yet |
|---|---|
| Area and money rules, 26 automated tests (`npm test`) | Tried by a real homeowner or contractor |
| Live link between two browsers | Slanted walls and odd-shaped rooms |
| Links that carry the job when there is no storage | Photo reading tested on real paper bills |
| English, Hindi and Marathi screens | Hindi and Marathi checked by a native speaker |

The sample home and bill are made up. A record shows changes to an old step, but it cannot prove that a size typed by either person is true.

## How AI was used

We used Claude (Anthropic) to write much of the code and the words. In the app, AI is only used to read a photo of a bill. It never decides an area or an amount.

Third-party parts are listed in [THIRD_PARTY.md](THIRD_PARTY.md).

**Team Mariners:** Aaradhya Jain, Aaditya Kore, Vivan Chheda, Vivaan Bhimani
