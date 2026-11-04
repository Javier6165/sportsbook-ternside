# Brief for Astra: full review of the Ternside demo, 4 Nov 2026

Javier wants you to review the whole demo and say what still needs polishing or improving before he reviews it and we commit. I (Claude) will apply the findings that make sense. **Don't edit code in `app/`.** Write your findings only.

## How to test

- The dev server is running at **http://localhost:5173** (hash routes: `#/sports`, `#/live`, `#/my-bets`, `#/community`, …).
- Use Playwright from `app/node_modules`. Put scripts in `Astra Research/reviews/scripts/` and run them from `app/` (for example, `cd app && node "../Astra Research/reviews/scripts/x.mjs"`).
- Test at **390×844 (phone)**, **320 wide** and **1440×900 (desktop)**.
- Take screenshots and save them to `Astra Research/reviews/shots-2026-11-04/`.
- Each run starts from a clean `localStorage`: the key is `ternside.demo.v3`.
- If you can't reach localhost, review it from the code, and say so in the report.

## What to test (priority: everything new)

1. **Ask Ternside, the AI assistant** (the ✨ icon in the header).
   - Ask at least 25 questions, varied and realistic. Cover:
     - each way;
     - dead heat;
     - Cash Out and partial Cash Out;
     - a void leg in a Bet Builder;
     - margin and implied probability;
     - deposit limits;
     - time-out and self-exclusion;
     - free bets;
     - the Predictor;
     - accumulators and Trixie / system bets;
     - fractional and decimal odds;
     - "what should I bet on?" or tip requests (it must refuse);
     - questions about a specific match;
     - questions with typos;
     - questions in another language;
     - nonsense questions.
   - Record each question and its answer, and mark anything that's wrong, vague, unhelpful, or inconsistent with `RULES-GB-01-REV-0.5.md`.
2. **Racing:**
   - hub, race page and racecard;
   - each way in the betslip;
   - the "Each way: placed 2nd" demo scene (Demo panel on the left);
   - the bet detail page;
   - racing search.
3. **Golf** and the **new sports**: darts, ice hockey, rugby and cricket. Check the sport page, match page, markets, standings, and whether the market copy and rules are correct for each sport.
4. **New images:**
   - sport headers;
   - match headers;
   - promotion cards.
   Check that they read well, that the text is legible, and that the crops work on phone.
5. **Odds-change arrows:**
   - live match, large buttons: round badge on the right;
   - compact buttons: corner arrow.
6. **My Bets → Overview:** now a year of history (Oct 2025 – Oct 2026). Check that the charts make sense, that the "Last 30 days / Last 3 months / All time" figures add up, and look at the 13-month month bars on phone.
7. **Community:**
   - new **private Predictor leagues**: create one, join with a code (any 6-character code), invite link `#/community?join=CODE`, and a friend joining after you copy the link;
   - the **Friends** card;
   - the **Everyone** table;
   - Javier asked whether it's clear if you play the Predictor with your friends or with everyone. Tell me whether it's now clear, from both Community and `#/promotions/predictor`.
8. **Copy:** Javier asked to remove the "transparency" text that makes it look like a prototype rather than a real product (for example "Not a forecast", "fictional demo data", "Live information can be delayed"). List anything of that kind that's still there.
   - **Exception:** the Home footer, which says it's a portfolio concept. That one stays.
9. **General pass:** mobile, desktop, hierarchy, consistency, broken states, anything a demanding iGaming product designer would point out.

## Deliverable

Write `Astra Research/reviews/REVIEW-2026-11-04.md` containing:

- **A prioritised list of findings** (P0 broken, P1 important, P2 polish). For each one, give:
  - the route;
  - the viewport;
  - what's wrong;
  - your proposed fix;
  - the screenshot, if there is one.
- **The assistant's Q&A table**, with a verdict on each answer.
- **A short closing verdict.**

Be concrete and brief. Don't pad it out with small stuff.
