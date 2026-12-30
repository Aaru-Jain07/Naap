# Naap

**Know what to get done. Agree it before you pay.**

![A hall in the designer, morning light](docs/walk.jpg)

## The problem

People start painting, tiling and repair work without knowing what their house needs, how much of it there is, or what was agreed. The contractor works on trust, his size and the owner's size never match, and both fight over the last bill.

## What Naap does

Naap is an AI planner for home work that both sides share.

1. **Show your house** in photos or plain words. Naap builds every room in 3D and measures it.
2. **Know what it needs.** Show the damp patch or say what is wrong. Naap lists the work in the right order, with what to ask.
3. **The contractor replies.** He speaks or types his price, says what he will not do, and when he can start. The owner accepts, asks for a change, or says no.
4. **Both talk** in one thread, each in their own language.
5. **Work, bill and payment** are checked against the sizes and rates both of them accepted.

![The hall on the landing page](docs/landing.jpg)

## Try it in 60 seconds

1. Run `python dev_server.py` and open http://localhost:8000. Nothing to install.
2. Press **Watch one job, start to end**. A guide walks through five steps and ends on the contractor's side.
3. Press **Start** to do your own: Naap asks one question at a time and gives an answer.
4. In **Work**, press **Make his link** and open it in a second window. Mark a coat there and the first window follows.
5. Press **Start**, then **Designing my house**, and pick a 2 BHK. Tap a wall to give it doors, windows, paint or tiles, drag furniture, then **Walk inside**.
6. Ask **Inchi**, the robot: "abhi kitna paisa du?"

| Questions first | The bill | Contractor's dashboard |
|---|---|---|
| ![One question at a time](docs/start.jpg) | ![Ask, with the reason](docs/answer.jpg) | ![Money due and what needs him](docs/work.jpg) |

## Where AI works, and where it must not

| AI does this | Without a key |
|---|---|
| Builds a house from speech, a floor plan and room photos | Fixed rules read common sentences; an on-device detector finds furniture, and printed plans are read in the browser |
| Finds damp, cracks, leaks, broken tiles and wiring trouble in a photo or a sentence | Common words in the sentence only |
| Turns "paint chaubis, chhat atharah, 6 din" into a price form | Fixed rules, Hinglish, Hindi and English |
| Translates the conversation for each side | Off |
| Suggests three replies from the facts of the job | Ready replies |
| Checks a photo of finished work for visible faults | Off |
| Answers questions as Inchi; reads a photo of the bill | Fixed answers; on-device text reading |

AI never sets a size, a rate or an amount. Those come from the measuring rules in `naap/measure.py`. A number in an AI reply that is not already in the job is refused (`honest()` in `naap/ai.py`), and a translation that changes a number is thrown away.

## The 3D

`web/js/real.js`: sun that comes through the real window holes and throws the shadow of the grill, contact shadows in corners, roughness and bump on walls and floors, a mirrored floor, dust in the beam, bloom and film tone. Morning, midday, evening and night. It steps down by itself on slow devices. The camera button makes a **real photo**: `web/js/trace.js` follows light paths off every surface on the visitor's own graphics chip, using [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) (MIT).

## Say your house, and it is drawn

"2 BHK, hall 14 by 12, kitchen ke paas balcony" becomes a full plan: rooms that touch, a door into every room, windows on outside walls, furniture that blocks nothing. Sizes you did not give are marked as guesses to correct. Then change it the same way: "sofa hatao aur jhula lagao", "bedroom ki wall B par khidki lagao". Or take a photo of a builder's floor plan.

![A sentence turned into a plan](docs/say.jpg)

- **What should I get done?** (`web/js/advise.js`): a few taps (new, old or repaint; damp, cracks, leaks, broken tiles, sparks; who lives there) become a list of work in the order it must happen, each with a reason, its measured size and what to ask the contractor. Fixed rules, not AI, and no prices. One tap makes it the job's work list or sends it on WhatsApp with the page where he fills in his rate.
- **Design from my photos**: the page asks for a floor plan, a corner photo of each room with its size, looks you like, and anything else in words. With `GEMINI_API_KEY`, Gemini reads the pictures; the room type and size you typed always win. Without it the photos never leave the phone. A small detector (YOLOX-Tiny, `web/js/eye.js`) finds beds, sofas, tables, chairs, TVs, fridges, plants and more in the browser, and the room gets those things, on the same side and in the same colour, instead of a standard set. It lists what it saw so you can correct it. A printed floor plan is read on the phone too (`web/js/planread.js`): room names, sizes and positions. It cannot see wardrobes, doors, windows or fans, and hand-drawn plans may not be read.
- With `GEMINI_API_KEY`, Gemini understands free speech and floor plan photos. Without it, fixed rules in `naap/talk.py` read common sentences in English, Hinglish, Hindi and Marathi.
- Either way the answer is only a list of allowed steps. `tidy()` drops unknown rooms, things and sizes, and `web/js/talk.js` checks each step again. One tap undoes it all.
- AI never works out an area or an amount.

## Three things that stop a fight before it starts

| | |
|---|---|
| **One list, many prices** | Send the same measured list to several contractors. Each fills only his rate, so nobody can hide money in the area. Prices come back side by side, with what each one leaves out |
| **Billed above his own quote** | Choose a contractor, and the bill step says when his rate went up and by how much |
| **Why our sizes differ** | When he gives another size, Naap looks for the reason: a window not taken off, a foot of extra height, tiles counted as paint, or another wall |

## Design the house

![Plan, model and walk through of a 2 BHK](docs/design.jpg)

- 14 kinds of room and 83 things at their real size, from a sofa, bunk bed and mandir to a gas cylinder, geyser and Indian toilet. Four ready homes from 1 RK to 3 BHK, or start with one empty room.
- Every wall is chosen on its own: doors, windows, paint, colour, tiles and what stands on it. A door between two rooms opens in both.
- Naap warns when a door cannot open, two things overlap or a window is covered.
- See it as a plan, as a model, or walk through at eye level. Undo, copy, exact sizes, save a picture.
- The design is already measured: paint, tiles, waterproofing and carpenter work go straight to quotes and the bill.

## For the person paying

| Step | What you get |
|---|---|
| **Rooms** | Say or type "hall 14 by 12, ek darwaza, do khidki", or measure length, width and height from two photos using a door, a window or an A4 sheet. Choose which walls get paint or tiles. Paint, tiles, false ceiling, waterproofing, skirting and wardrobes. Litres of paint and boxes of tiles |
| **Quotes** | Per sq ft of wall, per sq ft of carpet or one price: all compared on your measured area, with what each one leaves out |
| **Work** | Putty, primer and coats marked with photos. Extra work needs a yes first. A list of faults to fix before the last payment |
| **Bill** | Paste, type or photograph it. Naap says Pay, Ask or Hold, how much is clear, and which way of counting made it bigger |
| **Settle** | Each wall agreed or corrected by both. Pay in stages by UPI, he confirms each payment, and a slip you can print |

## For the contractor

`/work` is his dashboard: money due, sizes to answer, steps left, and a list of what needs him today. He can answer from that list, and send a new quote worked out from his own rates. His customer opens it with the same walls and sizes. No app and no login.

**Each side is told when the other does something:** a coat finished, a wall agreed, extra work asked, a payment sent or received. The bell shows it while Naap is open, and a notification comes when it is closed. Tapping it opens that job. The push itself is empty: the browser fetches the news with the private link, so Google or Mozilla never see what the job says.

Every page has a back button beside the name and one menu that reaches the rest.

Everything is in English, Hinglish, Hindi, Marathi, Gujarati, Bengali, Tamil and Telugu. **What is left** shows a different list for each way in: planning, a quote in hand, work going on, a bill to check, or designing. It is worked out from the job, and a guide walks through only what is still to do. The **?** button also explains the page, read aloud if you want. Every step goes into a record where each entry carries the code of the one before it.

## How it works

```mermaid
flowchart LR
  A[Rooms] --> C[Measuring rules]
  B[Bill: text or photo] --> C
  C --> D[Pay, Ask or Hold]
  D --> E[Contractor's link]
  E -->|yes or own size| C
```

### How good is a photo?

The wall's four corners give the slope of the picture and one thing of known size gives the scale. In 1,500 simulated photos for each case, with every tap about 1.5 screen pixels off:

| Known thing | Width, typical error | Width, 19 of 20 within | Height, typical error |
|---|---|---|---|
| Door 3 × 7 ft | 0.6 to 1.3% | 1.7 to 3.9% | 0.3 to 0.5% |
| Window 4 × 4 ft | 0.4 to 0.7% | 1.3 to 2.1% | 0.4 to 0.6% |
| A4 sheet | 2.3 to 4.3% | 6.8 to 13.4% | 1.7 to 2.3% |

The first number is for a photo taken straight on, the last for one taken 40° to the side. A wrong door size matters more than the taps, so Naap asks you to measure the door. The app shows how far off its answer may be.

The designer is in `web/js/design.js`, with the plan rules in `web/js/plan.js`, the furniture in `web/js/things.js` and the 3D in `web/js/house3d.js`. The lists of what is left are in `web/js/todo.js`. The questions are in `web/js/start.js`, the contractor's dashboard in `web/js/work.js`, photo measuring in `web/js/photo.js` and the guides in `web/js/tour.js`. The words are in `web/js/i18n.js` and `web/js/lang/`.

The backend is Python with no packages: `naap/measure.py` (rules), `naap/bill.py` (bill reader), `naap/app.py` (API and roles), `naap/push.py` (notifications), `naap/store.py` (storage). The browser runs the same rules in `web/js/measure.js` so the room answers while you type, and a test compares both on 400 random jobs. The walls in the app are drawn from scanned plaster by `web/js/wallart.js`; the landing mixes path-traced pictures of one hall, with the people at different work, in `web/js/hall.js`. Inchi (`web/js/inchi.js`) answers from fixed rules, not AI.

## Put it online

Import the repo in Vercel. No build settings are needed. Optional keys, on the server only:

| Key | What it turns on |
|---|---|
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Live updates, photos and payment confirmations between both people. Without them the link itself carries the job |
| `VAPID_PRIVATE_KEY` | Not needed: Naap makes its own notification key and keeps it in the storage. Set 64 hex digits here to use your own |
| `GEMINI_API_KEY` | Free speech for the house, floor plan photos, and better reading of bill photos |
| `GROQ_API_KEY` | Backup for all of that: used when Gemini fails, or alone when there is no Gemini key |

## What is real, and what is not yet

| Works now | Not yet |
|---|---|
| Area and money rules, 47 automated tests, plus checks of every ready home and all words (`npm test`) | Tried by a real homeowner or contractor |
| Live link between two browsers | Slanted walls |
| A house from words with fixed rules, 12 test sentences in three languages | Every Gemini feature with a real key: tested only with stand-in answers |
| Price, change request, new price, acceptance and chat between two browsers | The deal tried by a real contractor |
| Sun, shadows, reflections and four times of day | The real photo has only been run on a slow software renderer, not timed on phones |
| Notifications to the other side, tested in Chrome with the push delivered by the test | Delivery through Google's push service to real phones. iPhone Safari only shows updates while Naap is open |
| Links that carry the job when there is no storage | Photo reading tested on real paper bills |
| Screens in eight languages | Every language checked by a native speaker |
| Measuring from photos, right on two rendered walls (14 × 10 and 12 × 10 ft) and in simulation | The same on photos of real homes |
| Rectangular rooms with furniture on one floor | L-shaped rooms, more than one floor |

The sample home and bill are made up. Payments open your own UPI app; Naap never holds money and cannot see your bank. A record shows changes to an old step, but it cannot prove that a size typed by either person is true.

## How AI was used

We used Claude (Anthropic) to write much of the code and the words. The room pictures are our own Blender renders, not AI images. In the app, AI does the jobs listed in the table above. The person sees and can undo every step. It never decides an area or an amount.

Third-party parts are listed in [THIRD_PARTY.md](THIRD_PARTY.md).

**Team Mariners:** Aaradhya Jain, Aaditya Kore, Vivan Chheda, Vivaan Bhimani

## Room size from photos

The brief asks how big the house is, then which part to design, then for one photo from each corner of a room. One photo also works, and they may come in any order.

1. **The lens** (`web/js/size-lines.js`). WhatsApp removes a photo's lens data, so it is read from the picture: a room is built from three directions at right angles, and only one lens and one tilt make its long straight edges agree with them. On 32 test pictures it finds 26 mm to within half a millimetre, and it recognises 0.5x wide-angle photos.
2. **The shape.** Depth Anything V2 Small runs in the browser. `web/js/size-core.js` looks for the one room that explains all photos.
3. **The scale.** Things whose size hardly changes from home to home say how high the phone was held: a mattress is about 6 1/4 ft long, a grown person about 5 1/3 ft tall, a chair 2 3/4 ft. Without any of them, 5 ft is assumed.
4. **What is where.** The same bed in two photos settles which corner each was taken from. Furniture goes where it stands. A wall in several strong colours is taken for a wardrobe, with its own colours.

A side typed from a tape is never changed, and helps to correct the others.

**How close it is.** 32 computer-made photos of 8 furnished rooms with their lens data removed: with all photos of a room, 16 of 16 sides came out within 1 ft. On the first real bedroom (three wide-angle WhatsApp photos) it gives 14'9 x 11'6 x 9'3; that room has not been checked with a tape yet. Bills should use a tape.

## How the 3D rooms are made to look real

All twelve run in "Walk inside" on a computer; phones keep the cheaper ones and drop the rest when frames get slow.

| Technique | Where |
|---|---|
| Procedural noise | plaster patches, cloth creases, rug pile, haze |
| Normal maps | plaster, tiles, planks, wood grain, cloth (`soft.js` builds them from height pictures) |
| Roughness maps | tiles against grout, polished doors, paint |
| Ambient occlusion | 12 taps, rebuilt from depth |
| Soft shadows | one sun through real window holes and grills |
| Light through thin things | leaves, curtains, lampshades |
| Planar reflection | tile and marble floors |
| Water caustics | wall and ceiling near a tub, basin or bucket |
| Fresnel rim light | cloth, wood, leaves |
| Volumetric haze | twelve steps per ray through the sun's shadow map |
| Bloom | lamps and windows only |
| ACES tone mapping | last step, with dither |

"Take photo" goes further and traces real light paths on the graphics chip.
