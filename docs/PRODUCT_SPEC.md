# Inside Nine — product spec

Dec 17, 2026 · Abror

Inside Nine (working title) turns the Body Flow 3D explorer into a calm, week-by-week pregnancy guide. Its signature moment: following a meal from the plate to the baby.

## Summary

- **Problem.** Pregnancy apps show a fruit-size comparison and long article feeds. Food advice comes as rules with no “why”, which feeds anxiety and guilt.
- **Answer.** Show the mechanism. One idea per screen, one tap to go deeper, 3D only where it explains something text cannot.
- **What exists.** Body Flow 3D already has real-anatomy organs, particles that travel inside them, the gut-villus and liver-lobule close-ups, the portal vein to heart route, and a tour engine driven by data files.
- **What is new.** Uterus, placenta, umbilical cord, a fetus for each week, fetal circulation, and a mobile-first shell with onboarding.

## Users

The pregnant person is the primary user. The partner gets the same content through a shared link, with a layer of their own.

| User | Moment | What they need | What they get |
| --- | --- | --- | --- |
| Pregnant person | Weeks 6 to 40, often curious or worried late at night | Understand what is happening inside, and what their food does | A personal scene at their week, meal journeys, body questions |
| Partner | Feels outside the process | Feel involved and know how to help | The same week, plus one “what you can do” card |
| Curious guest | One visit, no pregnancy | Learn how it works | Every experience, no tracking |

## Principles

1. **Show before ask.** First value within 30 seconds, with zero input. Questions come only after the user has seen something worth personalising.
2. **The input is the visual.** Data is entered by touching the scene, never through forms or date pickers.
3. **One idea per screen.** At most about 40 words of text, and one tap to go deeper.
4. **The body is the menu.** Users tap where they feel something instead of browsing articles.
5. **Mechanism, not rules.** Every “avoid” or “eat more” comes with the why, shown in the body.
6. **Calm by default.** No red alerts for ordinary foods. Risks are shown in proportion, and the tone is never guilt.
7. **Private by default.** Data stays on the device. No account is needed to use anything.
8. **Free to explore.** The body can always be turned, zoomed and looked at from every side. Guidance is offered, never enforced: the user's hands always win.

## Onboarding and home

Onboarding is the signature experience itself, not a form in front of it. The user is hooked before being asked anything.

| Step | Typical pregnancy tracker | Inside Nine |
| --- | --- | --- |
| First screen | “Who are you?” and sign-up | A softly lit body and a plate: “Pick something you ate today” |
| First 30 seconds | Due date picker, notification prompt | The food travels to the baby in a 20-second journey |
| Personalising | A form | “Drag to where you are now”: the belly, uterus and baby grow live as the finger moves |
| Partner | A role question | Comes in through a shared link, so the role is known without asking |
| Home | A card feed and a fruit comparison | One living scene with three things to tap |

### First run

1. **Pick a food.** Five foods on a plate: eggs, lentils, salmon, yogurt, coffee. No sign-up.
2. **Watch it travel.** Mouth, gut, blood, liver, heart, uterus, placenta, cord, baby. It ends on the baby, close up.
3. **Drag to now.** One question, asked inside the scene. Dragging scrubs through the 40 weeks. A typed due date is the fallback, and “I’m not pregnant” opens guest mode.
4. **Land at home.** The same scene, now set to the user’s week.

### Home: one living scene

- **The baby.** What it is building this week, in one sentence and one close-up.
- **Your body.** Tap where you feel something (chest, belly, back, bladder) for a 15-second “why”.
- **The plate.** Follow any meal to the baby.

The scene moves on by itself each week, with a quiet dot on what is new. Baby size is shown at real size on the screen. Once the baby is larger than the screen, it is shown against an outline of a hand. No fruit comparisons.

## Signature experiences

### Follow a meal to the baby

Each food breaks into coloured nutrient particles that take the real route through the body. A journey runs 15 to 25 seconds, pauses at any stop, and gives one sentence per stop.

**A meal reaches the baby in nine stops, and five already exist.**

```mermaid
flowchart TB
  subgraph today["Exists today in Body Flow 3D (tours 1 to 4)"]
    direction LR
    A["Stomach<br/>churns food"] --> B["Gut villi<br/>into the blood"] --> C["Portal vein<br/>to the liver"] --> D["Liver<br/>sorts, stores"] --> E["Heart<br/>pumps it out"]
  end
  subgraph build["New in Inside Nine"]
    direction LR
    F["Uterine artery<br/>to the placenta"] --> G["Placenta<br/>bloods never mix"] --> H["Umbilical cord<br/>vein to the baby"] --> I["Baby<br/>builds bones, brain"]
  end
  E -- through the aorta --> F
  classDef gate fill:#e3eefb,stroke:#2b6fd6,stroke-width:2px;
  classDef baby fill:#fdebe4,stroke:#e8743b;
  class G gate;
  class H,I baby;
```

The top row runs on today’s engine. The bottom row, from the uterine artery to the baby, is the new build.

The journey ends on what the baby is building that week, for example: “This week the bones are hardening. The calcium in this yogurt goes there.” That link from food to this week’s development is what sets the product apart.

The moment of surprise: the gut’s villi and the placenta’s villi look alike. Both are finger-shaped and pass nutrients into blood, yet the mother’s blood and the baby’s blood never mix.

### The placenta gate

This is a close-up of one placental villus. The user drags a substance onto it and watches what happens. The placenta is a selective gate, not a wall.

| Substance | Crosses | What the scene shows |
| --- | --- | --- |
| Glucose | Yes, easily | A steady stream carried by transporters |
| Amino acids | Yes, pulled in | Pumped uphill: the baby’s level ends higher than the mother’s |
| Iron | Yes, pulled in | Actively taken, with the baby given priority |
| DHA (omega-3) | Yes, selectively | Picked out by dedicated transporters for the brain |
| Oxygen | Yes | Diffuses across, hands off from mother’s blood to baby’s |
| Caffeine | Yes, freely | Crosses, then lingers: the baby’s liver clears it very slowly |
| Alcohol | Yes, freely | The baby’s level climbs close to the mother’s |
| Antibodies (IgG) | Yes, late | Carried across, mostly in the third trimester |
| Most bacteria, blood cells | No | Bounce off; blood never mixes |
| Listeria | Can cross | The rare exception, and why soft-cheese advice exists |

### The 40-week body

The drag-to-now control from onboarding works at any time. As the uterus grows it pushes the organs aside, and each common symptom gets a cause the user can see.

- Stomach pushed up, its top valve relaxed by progesterone: heartburn.
- Bladder squeezed: frequent urination.
- Diaphragm raised: shortness of breath.
- Blood volume up by about 40 to 50%: a harder-working heart.

A switch shows the baby’s own circulation. The placenta does the work of its lungs, gut and kidneys, and blood skips the lungs through two shortcuts.

### Body questions

Tap where you feel it. A library of about 20 common questions, each a 15-second scene: heartburn, back pain, swelling, tiredness, cravings, kicks.

### Partner layer

It opens through a link the pregnant user shares. The partner sees the same week and the same scene, plus one card: what you can do this week, and why it helps. Private logs stay private unless shared.

## Tracking

Tracking stays light: seven nutrient dots, no calories, no weight, no streaks.

- **Logging is the plate.** Tapping the foods of a meal logs it, and the journey can be watched or skipped.
- **Seven dots.** Each fills through the day as logged foods cover it. An empty dot suggests one food, never a warning.
- **Weekly recap.** Which nutrients were covered, plus one positive suggestion tied to what the baby builds next week.
- **One notification a week at most**, for example “Week 21 is here”. No guilt reminders.

| Nutrient | Daily target in pregnancy (approx.) | What the baby uses it for |
| --- | --- | --- |
| Folate | 600 mcg DFE | Neural tube, which closes by about week 6 |
| Iron | 27 mg | Extra blood volume, then the baby’s own iron stores late on |
| Iodine | 220 mcg | Thyroid hormone for brain development |
| Choline | 450 mg | Brain and spinal cord |
| DHA | 200 to 300 mg | Brain and eyes, mostly in the third trimester |
| Calcium | 1,000 mg | Bones, mostly in the third trimester |
| Vitamin D | 15 mcg (600 IU) | Using calcium, building bones |

Targets are approximate US values written from memory. Before launch they need checking against ACOG and NIH, with a localised set for the NHS (UK) and WHO.

## Content and safety

Every claim needs a source and a clinical review before it ships. This is an explainer, not medical advice.

- **Sources.** ACOG, NHS, WHO and peer-reviewed reviews. Each scene stores its source links in its data file.
- **Review.** A midwife or OB signs off every week’s content and every food fact before release.
- **Regional rules.** Advice differs by country, for example the caffeine limit: 200 mg a day (ACOG, NHS) against 300 mg (WHO). The region is set once and changes the numbers.
- **Tone.** Avoid words like “dangerous” for ordinary foods. Real risks (alcohol, listeria, raw fish) are stated plainly, once, with the why.
- **Red flags.** Bleeding, severe pain, reduced movements or fever always show “contact your midwife or doctor now”, never an explanation scene.
- **Languages.** English and Russian at launch, reusing the existing i18n system.

## Privacy

Pregnancy data is sensitive, so the app collects as little as it can and keeps it on the device.

- Week, due date and meal logs are stored only in the browser (IndexedDB). There is no server-side copy.
- No account, no email, no third-party analytics SDKs or ad trackers.
- Product analytics are anonymous counts with no identifiers, for example “meal journey completed”.
- Partner sharing sends a link with the week only. Logs are shared only when the user chooses.
- Export and “delete everything” sit one tap away in settings.
- Privacy is part of the pitch: “Your pregnancy stays on your phone.”

## Tech approach

The app keeps the current stack (Vite, React 19, React Three Fiber, zustand) and most of the engine. The new work is the pregnancy anatomy and a mobile shell.

| Area | Reused from Body Flow 3D | New |
| --- | --- | --- |
| Scene | Canvas, camera rig, materials, label overlay | A torso hull that grows by week |
| Anatomy | BodyParts3D organs (1.7 MB model), centerlines | Uterus, placenta, cord, a fetus by week, organ offsets by week |
| Flows | ParticleFlow, food and blood networks | Uterine artery to placenta to umbilical vein, plus fetal circulation |
| Close-ups | Gut villus, liver lobule | Placental villus with the drag-a-substance gate |
| Journeys | Tour engine, data files, effects registry | Meal journeys built from a food and a week; body-question scenes |
| App | i18n, store | Mobile PWA shell, onboarding, home scene, plate, nutrient dots, IndexedDB storage |
| Data | None | Food-to-nutrient table, week-by-week content with sources |

- **Fetus model.** Eight stylised key stages (weeks 8, 12, 16, 20, 24, 28, 32, 40), blended between with morph targets. Soft and glowing, not photoreal, to avoid the uncanny look.
- **Organ displacement.** Animated offsets and gentle scaling per week, not a physical simulation.
- **Performance.** Target 60 fps on a three-year-old mid-range Android phone, and the first scene interactive within 3 seconds on 4G. Particles stay instanced, and close-ups load on demand.

## Scope

The MVP proves one thing: that following a meal to the baby makes people understand, and come back.

**MVP (phase 1)**

- First run: plate, journey, drag to now
- Home scene with the baby, the plate and 5 body questions
- Meal journeys for 12 foods
- Placenta gate with 6 substances
- 40-week body at 8 key stages
- English and Russian, on-device storage, installable PWA

**Phase 2:** nutrient dots and weekly recap, partner link, 20 body questions, 40 foods, regional settings.

**Phase 3:** fetal circulation switch, more languages, optional encrypted backup, and a clinic mode midwives can use to explain things during appointments.

**Out of scope:** calorie or weight tracking, symptom diary, forums, contraction timer, article feeds, ads, and AI chat that gives medical advice.

## Success metrics

The main measure is understanding, not time spent in the app. Targets are proposals, to be reset after a beta with about 30 pregnant users.

| Metric | Proposed target | Why it matters |
| --- | --- | --- |
| First-run completion (food picked to week set) | 70% | Shows that “show before ask” works |
| Time to first value | Under 30 s | Principle 1 |
| Understanding uplift on a 5-question check | +30 points, before vs after | The real goal |
| Return in week 2 | 50% of users who set a week | Weekly habit |
| Meal journeys per active user per week | 3 | Core loop |
| Partner link opened | 25% of pregnant users | Partner layer works |
| Reported clinical errors left open | None for more than 7 days | Trust |

## Risks and open questions

| Risk | Mitigation |
| --- | --- |
| A medical fact is wrong | Clinical sign-off gate, sources stored per scene, a “report an error” button |
| Pregnancy loss: weekly content keeps arriving | A gentle “pause or stop” option that halts all week content and notifications at once |
| Scenes make users anxious (caffeine that lingers, for example) | Calm wording, risks in proportion, testing with pregnant users before launch |
| Fetus visuals feel uncanny or upsetting | Stylised models, tested early with users |
| 3D is too heavy for older phones | Performance budget, plus a 2D fallback for each scene |
| Personal advice makes it a regulated medical device | General education only, no individual diagnosis or dosing |

**Assumptions made in this spec**

- The pregnant person is the primary user, and the partner joins by link.
- A weekly learning product with light tracking, not a daily tracker.
- A full pivot: today’s five tours return as parts of meal journeys and body questions.

**Open questions**

- [ ] Final name (Inside Nine is a working title)
- [ ] Who does the clinical review, and is it paid or a partnership?
- [ ] Fetus models: commission an artist, or build procedurally?
- [ ] Launch regions, which set the guideline values and languages
- [ ] Business model: free, a one-time purchase, or a clinic licence?
