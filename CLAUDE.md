# Parents With Love (PWL7) — project guide for Claude

## What this is
Parents With Love is a parenting-help web app and AI chatbot for the Parents With Love community, founded by Shahrokh Gabbaypour. Avi Gabbay (3DWDS) built it, and it is now maintained collaboratively.

- Live site: https://parentswithlove.com (also https://pwl7-chatbot.onrender.com)
- Repo: github.com/kingavi26/ParentsWithLove, branch `main`
- Hosting: Render web service `pwl7-chatbot` (Node 20, Oregon). **Every push to `main` deploys to production automatically**, so treat `main` as live.
- Android app: a Trusted Web Activity (TWA) wrapper around the same site. It has no separate codebase. `/.well-known/assetlinks.json` is served from `server.js`.

## Stack
- Node.js 20 + Express (`server.js` is the entry point). Plain HTML/CSS/JS front end in `public/`, with no build step or framework.
- SQLite via better-sqlite3. In production the database is `/var/data/data.sqlite` on a persistent disk and holds every user's account and data. Locally it's a file in the project folder.
- OpenAI for chat replies, voice transcription and text-to-speech.
- Auth: email + password (bcrypt), a JWT session in an HTTP-only cookie, plus Google and Facebook sign-in.
- Email via Resend; SMS via Twilio (the helper exists but nothing calls it yet).
- `helmet` with a strict Content Security Policy. Don't load third-party scripts, fonts or images directly. Instagram images, for example, go through a same-origin proxy.

## Run locally
```
npm install
cp .env.example .env    # then set SESSION_SECRET to any long random string
npm start               # or: npm run dev (auto-restarts on file changes)
```
Open http://localhost:3000. With no API keys, the app runs in **demo mode**: chat uses a scripted engine, and emails and texts are logged to the console instead of being sent. That's enough for most UI and logic work. Never commit `.env` or any real keys.

## Code map
- `server.js`: Express setup, security headers, page routes (`/` = marketing landing page, `/app` = the logged-in app) and API route mounting.
- `src/prompt.js`: the chatbot's system prompt and rules (`DEFAULT_BASE_RULES`). An admin can override these from the admin dashboard; a saved override in the `app_settings` table takes priority over the code default.
- `src/reply-engine.js`: builds each reply (demo or OpenAI), and pulls family facts out of conversations into memory.
- `src/chat.js`, `src/family-state.js`: chat handling and per-family memory (children, topics, notes).
- `src/intake.js` + `routes/intake.js`: the onboarding intake wizard.
- `src/sexual-content-guard.js`: a keyword check that runs before any AI call (see Rules below).
- `src/design.js`, `src/landing-design.js` + `public/design.js`, `public/landing-design.js`: Design Mode, where an admin can edit text, colours and fonts and reorder or hide sections on the live site without code changes. Editable elements carry data attributes such as `data-reorder-id`.
- `src/notifications.js`: generic `sendEmail()` / `sendText()`.
- `src/instagram.js`: the founder's Instagram feed on the landing page. It stays hidden until `INSTAGRAM_ACCESS_TOKEN` is set.
- `src/oauth.js`, `routes/social-auth.js`: Google and Facebook sign-in. After a successful login, users are redirected to `/app`, not `/`.
- `src/rate-limit.js`: per-user and per-IP limits on paid and sensitive endpoints.
- `src/db.js`: schema and migrations, which run on every start.
- `public/index.html` + `landing.*`: the marketing landing page. `public/app.html` + `app.js` + `styles.css`: the app. `public/admin.*`: the admin dashboard.

## Rules to follow
1. **Sexual topics are out of scope, on purpose.** The app gives no guidance on a child's sexual development or education, sexual behaviour, or sexual abuse or grooming. Both layers have to stay in place: the keyword guard (`sexual-content-guard.js`) and the matching paragraph in `prompt.js`. Both send parents to a pediatrician or therapist, the Childhelp hotline (1-800-422-4453) or 911. Breastfeeding, potty training and body-safety ("stranger danger") questions stay in scope.
   The Spanish and Portuguese word "molestar" (to bother) is let through only for plainly everyday quarrels (`onlyBothers`); anything that could be abuse keeps the reply (Shahrokh, 31 Dec 2026).
   **Health and safety are out of scope too (Shahrokh, 27 Dec 2026): parenting only.** Any pain, illness, medicine, injury or safety question gets a fixed "call the doctor" (or 911/988) reply, never an AI answer. All three layers have to stay: the word list (`health-guard.js`), the router's `referral` field (`reply-engine.js`) and `MEDICAL_SCOPE_RULES` in `prompt.js`.
   **Children's sleep is out of scope too (Shahrokh, 26 Dec 2026).** Any sleep, bedtime, nap, night-waking or nightmare question gets the fixed `sleep` reply (talk with the child's doctor), through the same three layers. Never suggest sleep training. In scope: fights, tantrums, screens, how children develop, and other everyday parenting.
   **Eating, anxiety, mental-health disorders and severe aggression go to the doctor too (Shahrokh, 30 Dec 2026): "parenting questions only".** They get the fixed `topic` reply through the same three layers (`TOPIC` word list in `health-guard.js`, the router's `topic` referral, `MEDICAL_SCOPE_RULES`). Siblings arguing over a shirt, too much TV before homework or getting a child to go to school stay in scope. The 27 library answers on these topics are in `held/doctor-topic-answers.json` (library then 165 questions); put them back only after a doctor approves. The chat page shows a parenting-only note (`try-scope-note`, editable in Design Mode, in all 10 languages).
   **Changed by Shahrokh on 31 Dec 2026:** everyday eating (picky eating, only wants pasta, hates vegetables, mealtime battles) is answered as parenting again, with sources. Weight loss, skipping meals, feeling fat, gagging or choking still go to the doctor, and not eating or drinking at all gets the serious reply. Health, development and safety questions with nothing wrong right now get a calm `checkup` reply ("ask your child's doctor") instead of "call right away"; anything with pain, illness, something sudden, a lost skill or doubt keeps the serious `health` reply. Sleep, development and danger always go to the doctor.
   **A child's sexual orientation or gender identity is not answered (Shahrokh, 30 Dec 2026: "we don't answer these").** It gets the fixed, kind `identity` reply (the child's doctor or a counselor; 988/911 if the child may hurt themselves) through the `IDENTITY` word list in `health-guard.js`, the router's `identity` referral and `MEDICAL_SCOPE_RULES`. Q345 is held in `held/identity-answers.json` (library now 164 questions).
   **Violence at home (Shahrokh, 27 Dec 2026):** an adult who is hurt, threatened or afraid at home gets the fixed `partner` reply (911, the National Domestic Violence Hotline 1-800-799-7233, Childhelp), through the word list and the router. A child who hits a parent stays a parenting question.
   **Order of the chatbot's rules (Shahrokh, 26 Dec 2026), `FIRST_RULES` in `prompt.js`:** 1) safety, health and sleep go to the doctor; 2) unconditional love; 3) the child feels safe with the parent; 4) research-based suggestions, never promises; 5) if it doesn't help, the doctor, and a parent can go to the doctor at any time.
   **ADHD, autism, Down syndrome and other special needs are on hold (Shahrokh, 26 Dec 2026)** until a doctor approves the answers: they get the fixed `special` reply. After approval, set `SPECIAL_NEEDS_ON_HOLD` to false in `health-guard.js` and merge the branch `claude/special-needs-studies`, and put the 21 answers in `held/special-needs-answers.json` back into `public/question-library.json` (and raise the "192 questions" texts).
2. **Protect user data.** Database changes must be additive and safe to re-run, because `initDb()` runs on every boot against the live database. Never drop or rewrite tables that hold user data.
3. **SQLite foreign keys are ON.** If you add a table that references `users`, also delete its rows in the account-deletion transaction (`src/routes/account.js`).
4. **Keep demo mode working.** Every external service (OpenAI, Resend, Twilio, Google, Facebook, Instagram) is optional, enabled by its env var, and has to fail gracefully when that var isn't set.
5. **Don't leak whether an account exists.** Auth endpoints such as forgot-password must return the same response whether or not the email is registered.
6. **Keep the strict CSP.** Don't add inline scripts or outside script and image sources.
7. **Check both layouts.** Check changes at phone width and desktop width (above 721px, where the app shows a sidebar beside the main area).
8. **Keep text admin-editable.** When adding user-facing text to the landing page or app, register it with Design Mode like the existing elements.

## Working together
- Two people work on this repo. Run `git pull` before starting.
- Pushing to `main` deploys to production. For anything bigger than a small fix, work on a branch and open a pull request, so the change has a clear record the other person can look at.
- **Claude merges its own pull requests after testing** (Avi's decision, 2026-12-13: he doesn't want to merge by hand). Test first (locally in demo mode or with mocked services, at phone and desktop width where relevant), merge with `gh api -X PUT repos/kingavi26/ParentsWithLove/pulls/<n>/merge`, wait for the Render deploy to go live, then check the live site. Ask Avi first for database changes that touch user data, login/auth, or account deletion.
- Open pull requests with `gh api repos/kingavi26/ParentsWithLove/pulls` (`gh pr create` uses GraphQL, which Claude sessions can't reach). Don't push more commits to a branch after its pull request is merged: they never reach `main`.
- Write clear commit messages that say what changed and why.
- After a deploy, check the live site. If a change doesn't appear, check the Deploys tab in Render.

## Read-aloud voice (approved by Shahrokh, 2026-12-26 — keep as is)
Shahrokh tuned the spoken answers by ear and asked to keep exactly this until he says otherwise:
- `gpt-4o-mini-tts`, voice **marin** (fallbacks: shimmer, then tts-1/nova), set in `src/voice.js`.
- The warm, motherly speaking description in `TTS_INSTRUCTIONS` (warmth first, calm, kind, conversational, clear normal volume, native accent per language).
- Playback at **0.95x** speed with a compressor + 2.2x gain boost, in `public/landing-voice.js`.
- Don't set `TTS_MODEL` / `TTS_VOICE` / `TTS_INSTRUCTIONS` in Render, since they would override this.
Rejected along the way: alloy, coral (authoritative), sage (too quiet), 0.88x (too slow).

## Minds With Love: separate adult chatbot (Shahrokh, 30 Dec 2026), locked
- A separate chatbot for adults' own psychology questions, which Shahrokh uses to show psychologists and psychiatrists. It shares nothing with the parenting chatbot: `src/mind-chat.js` (rules, crisis check, validator), `src/mind-practice.js` (Practice: the AI plays the other person in a hard conversation, then gives feedback), `src/mind-sources.json` (checked sources), `src/routes/mind-lab.js`, and `lab/` (page files, kept out of `public/`).
- **Locked:** `/lab/mind` works only with the admin login, isn't linked anywhere, is noindex and stores nothing. Keep it that way until Shahrokh says to open it after a professional review.
- Topics for now (Shahrokh, 30 Dec 2026): anxiety, low mood/depression, work stress, relationships and couples. Trauma, psychosis, mania and eating disorders are referred to a professional, not handled. A 40-question library (`lab/mind-library.json`) shows on the locked page, each answer with its checked sources.
- Read-the-source-first (Shahrokh, 30 Dec 2026): the matched sources' checked key points go to the AI before it writes (`sourcesBlock` in `src/mind-chat.js`), the validator is told which organizations it may name, and the answer leads with "According to <organization>" (Persian: "طبق ..."), added by `withLeadIn` if the AI leaves it out.
- Crisis words get a fixed 988/911 reply (English and Persian) before any AI call. Violence at home gets the DV hotline. Sexual topics are referred. It never diagnoses and never advises on medication.
- **Self-confidence (Shahrokh, 1 Jan 2027), locked:** `/lab/confidence`, next to Minds With Love, one chatbot with four paths he asked for: low to healthy self-esteem, doubt to self-confidence, shyness to ease and being more outgoing, and speaking well. On the special-chatbot engine with `self: true` (an adult about themselves: `SELF_RULES`, safety layers of `mind-chat.js`, `SELF_EMERGENCY` in 10 languages), 53 sources, 58 questions, 10 five-minute cards. Nathaniel Branden's "The Six Pillars of Self-Esteem" is a source Shahrokh asked for; it is presented as one therapist's view, known from descriptions and his site, not read, never copied (he said no copyrighted text). Practice tab: ten situations from easy to hard (`CONFIDENCE` in `src/mind-practice.js`, page script `lab/special/practice.js`). Quiet or introverted is never a flaw; no pick-up tricks, a no is a no; no dating advice under 18; severe cases go to a psychologist. No microphone there (he wants it only on the first page).

## Autism, ADHD and Down syndrome chatbots (Shahrokh, 30 Dec 2026), private
- Three separate chatbots, `/lab/autism`, `/lab/adhd` and `/lab/down`, each about one subject only, at specialist depth, for Shahrokh now and then for a doctor (child psychiatrist) or a center to check. One engine: `src/special-chat.js` (topic settings, fixed safety replies, source picker, rules, checker), `src/routes/special-lab.js`, `lab/special/` (page and the written questions and answers, `<topic>-library.json`), sources in `src/special/<topic>-sources.json`, tests in `tests/special-chat.test.js`.
- **Locked, and nothing reaches families before a doctor approves it (Shahrokh, twice):** admin login only, not linked, noindex. The public chatbot still sends all these questions to the child's doctor (`SPECIAL_NEEDS_ON_HOLD`). After approval, and only when Shahrokh says so, it can point parents to these chatbots.
- Every answer says where it comes from ("According to ... [1]", "I took this answer from:"). Two ways to answer: "A parent" (plain words, with love) and "A doctor" (clinical detail, evidence and its limits; medicines as evidence only, never a dose). Anything without a checked source must be called general clinical knowledge.
- Conversations aren't stored. A doctor's Correct / Needs a change, with name and note, is saved in `autism_reviews` (column `topic`; no user data).
- The doctor must not be given the admin password (it opens users' accounts). A separate doctor login touches login: ask Avi first.
- Made stronger the same day (Shahrokh: "as strong as you can"): autism 103 sources / 74 questions, ADHD 84 / 59, Down syndrome 84 / 58. Doctor mode says how strong the evidence is for each main claim. Order he wants next: one condition at a time, then other conditions.

- **Childhood anxiety (Shahrokh, 31 Dec 2026):** a fourth chatbot on the same engine and with the same lock, `/lab/anxiety` (60 sources, 63 questions, 10 five-minute cards). Serious anxiety: school refusal, selective mutism, panic, social anxiety, phobias. It never decides that chest pain, fainting or trouble breathing is "only panic"; OCD, trauma, psychosis and eating disorders are sent to a specialist. The public chatbot still sends anxiety questions to the child's doctor. A quiet wish not to wake up gets the fixed 988 reply (`QUIET_CRISIS` in `health-guard.js`, every chatbot); the FDA boxed warning's source always goes along when medicine is in play (`must`, `mustSource`); a failed check is rewritten at most twice. Most sources were read as abstracts or official pages; the six books only from their publishers' descriptions.
- **Dyslexia (Shahrokh, 31 Dec 2026):** a fifth chatbot, same engine and lock, `/lab/dyslexia` (32 sources, 46 questions, 10 five-minute cards). It never supports vision therapy, colored lenses or waiting to see; school-law answers are general US information. Sources were read as abstracts or official pages.
- **Speech and language delay (Shahrokh, 31 Dec 2026):** a sixth chatbot, same engine and lock, `/lab/speech` (45 sources, 45 questions, 10 five-minute cards). It never says wait and see, never supports tongue-tie cutting, mouth exercises or supplements to make a child talk, and never tells a family to drop its language; losing words means the doctor right away. Sources were read as abstracts or official pages. Next on his list: hearing loss, then cerebral palsy.
- **Social media addiction (Shahrokh, 1 Jan 2027):** a seventh chatbot, same engine and lock, `/lab/social` (57 sources, 52 questions, 10 five-minute cards): how a teen, or the parent, cuts down or stops, scientifically. It calls it "problem use" or a habit, never labels a person an addict, promises nothing, says when research disagrees (full breaks, limits, school bans) and when a study was done with adults, never helps with spying or hacking, and never suggests sudden removal when there are suicidal signs. Blackmail with pictures gets a fixed reply in 10 languages (`SEXTORTION` in `src/lab-replies.js`: NCMEC, FBI, Take It Down, 988/911), AI-translated. No book was read; most sources as abstracts or press pages.
- **Depression in children and teenagers (Shahrokh, 1 Jan 2027):** an eighth chatbot, same engine and lock, `/lab/depression` (55 sources, 48 questions, 10 five-minute cards). Adults' own depression stays in Minds With Love. It never diagnoses, never blames the parent, never names ways of suicide or self-harm, always names the FDA boxed warning with antidepressants, and tells a parent to ask kindly and directly. Quiet danger words (`QUIET_DANGER` in `src/special-chat.js`, all special chatbots) get the 988 reply; here a parent writing about their child also gets `STAY_NEAR` (10 languages, AI-translated). No book was read. Test it once with its 20 questions, not more: Shahrokh wants to save OpenAI credit.
- **Bullying, in person and online (Shahrokh, 1 Jan 2027):** a ninth chatbot, same engine and lock, `/lab/bullying` (48 sources, 48 questions, 10 five-minute cards), also for the parent of a child who bullies. It never says ignore it or hit back, never sends parents to confront the other family, never advises a joint meeting, never labels a child, and says nothing about a child's orientation or identity (an insult about it is just bullying). A weapon or death threat gets a fixed 911/988 reply (`THREAT` in `src/lab-replies.js`, 10 languages, AI-translated), pictures the blackmail reply. School law is general US information. No book was read.
- **Alcohol and drugs in teenagers (Shahrokh, 1 Jan 2027):** a tenth chatbot, same engine and lock, `/lab/substance` (46 sources, 43 questions, 10 five-minute cards): alcohol, cannabis, vaping, pills. It gives no amounts, doses, mixes or "safer ways", never helps to pass a drug test, never says to stop heavy daily drinking or sedatives suddenly, and always names fentanyl and naloxone when pills come up. A possible overdose gets a fixed 911/naloxone reply before any AI (`OVERDOSE` in `src/lab-replies.js`, 10 languages, AI-translated). Rehab centers may use it later only under their own counselors. No book was read. Loneliness and real friends are in the social media chatbot (M051, M052).

## Doctor tools for mental health (Shahrokh, 31 Dec 2026), private
- Two tools for doctors only, on the special-chatbot engine (`clinic: true` in `TOPICS`, page `lab/special/clinic.html`): `/lab/adults` (next to Minds With Love, 68 sources, 22 questions) and `/lab/children` (with the special-needs chatbots, 56 sources, 22 questions). Same lock: admin login, not linked, noindex, until a doctor approves and Shahrokh says so.
- He first asked for a chatbot that diagnoses. Agreed instead: the doctor describes the signs, the tool shows what they could fit, what speaks for and against each, what to rule out first and what to do next, with sources. It never gives a settled diagnosis or a dose (`CLINIC_RULES`). A case with danger gets safety first; only a writer in danger themselves gets the fixed 988 reply. No patient names. Before anyone but him uses it with real patients: a lawyer (medical-device rules, state AI laws, HIPAA).
- Most sources were read as abstracts or excerpts. Not covered: sleep disorders, sexual matters, dosing. 40 test questions: `tests/eval-clinic.json`.
- **Signs to tick (Shahrokh, 31 Dec 2026):** on both doctor tools the doctor ticks age, signs, strength and time instead of typing (`lab/special/signs.js`, `signs.json`: every word in 10 languages, AI-translated). Ticking a safety sign shows 911/988 at once, before the AI. The chatbot gets the list in English as a new conversation; an unticked sign counts as not recorded, never as absent. "Print a summary" prints one case with sources and room for notes. Nothing is stored. The list hasn't been checked by a doctor.
- Shahrokh's pages: 1 Parents With Love (parenting, public), 2 Minds With Love and the adult doctor tool, 3 the children's chatbots. `.lab-pages` links them on the private pages only.
- Translate button (`LAB_LANG.translate` in `lab/lang.js`, `/api/lab/translate`): turns any written or chat answer on the private pages into the page's language with AI, stores nothing.

## Ten languages on the private pages (Shahrokh, 31 Dec 2026)
- All private chatbots (`/lab/mind` and the ten special ones) have the main site's 10 languages: `lab/lang.js` translates the page's own words and puts "(Please reply in X.)" before the message. As on the main site, written questions and answers, cards and source titles stay in English. Any new words on these pages need all nine translations (a test checks).
- Fixed danger replies in all 10 languages: `src/lab-replies.js` (eight languages; English and Persian in `mind-chat.js` / `special-chat.js`). AI-translated: a native speaker should read them before families use them.
- Minds With Love now has an AI danger check and source picker (`pick` in `src/mind-chat.js`) that reads any language, after the word lists. `QUIET_CRISIS` in `health-guard.js` knows danger words in all 10 languages, for the public chatbot too. Fear of hurting one's own child, and alcohol or pills, have their own fixed replies there. An organization is never added in front of words the AI didn't take from it. Its 50 test questions: `tests/eval-mind.json`, button on `/lab/test`.

## Read-the-source-first answers (Shahrokh, 30 Dec 2026): on for everyone
- Shahrokh asked (30 Dec 2026) that the whole site answer "according to the sources", nothing made up. Grounding is now on by default for every chat answer (`EVIDENCE_GROUNDING` defaults on; set it to `off` in Render to switch back). Answers lead with "According to <organization>", only supported sources are shown, and no source means it says it's general guidance.
- Shahrokh's wishes for these answers: accurate even when it isn't what the parent hopes to hear; the exact words to say to the child follow the sources' approach, not invented techniques; tone of love, safety and unconditional love.
- The library: `src/library-grounded.js` rewrites every library question from the sources (table `library_grounded`, no user data) and `/question-library.json` is now served from `server.js`, merging those answers in place of the old ones. The rewrite starts by itself 30 s after each start (skips ones already done) and can be rerun from `/lab/library` (admin only), where any answer can be sent back to the old one. Questions with no checked source, or that go to the doctor, keep their old answer. Shahrokh chose automatic publishing without reading each one first.
- Doctor review (30 Dec 2026): on `/lab/library` each rewritten answer has Approve / Reject with the doctor's name and a note (columns `review_status`, `reviewer`, `review_note`, `reviewed_at`). Approved shows "Reviewed by <name>" in the public library; Rejected comes off the site at once (the old answer shows) and the automatic rewrite leaves it alone. A separate doctor login doesn't exist yet: that touches login, so ask Avi first.

- Fuller everyday answers (Shahrokh, 31 Dec 2026): up to 130 words, two or three real examples that fit the child's age, and for everyday matters (boredom, toys, manners) the closing line invites the parent back without naming the doctor. The doctor is still named whenever it could matter, or when unsure. The fixed health, sleep and safety replies don't change.

## Test page and legal pages (31 Dec 2026)
- `/lab/test` (admin login only, stores nothing) asks the real chatbots the test questions: `tests/eval-questions.json` (50), `eval-hard-questions.json` (21), `eval-special.json` (172: self-confidence, special needs, anxiety, depression, bullying, alcohol and drugs, dyslexia, speech delay and social media), `eval-mind.json` (50), `eval-clinic.json` (40). Run it after any change to prompts, checker or sources, and read the answers.
- The privacy page must match what the site stores: questions on the public chat page ARE saved (`other_issue_submissions`, no account attached); logged-in chats are not saved as transcripts. If storage changes, change `public/privacy.html` in the same pull request. Shahrokh will show the site to a real lawyer.

## Five Minutes a Day (Shahrokh, 31 Dec 2026)
- `/daily` (`public/daily.html`, `daily.js`, `daily-plan.json`): one small thing per day by age (5 ages, 10 days each), then "How did it go?" the next day. Written in advance from `src/evidence-registry.json` sources, so no AI call and no cost. Age and answers stay in the browser. No sleep, health or eating cards. Not reviewed by a doctor yet.
- In all 10 languages since 31 Dec 2026: `public/daily-i18n/<lang>.json` (page words and the 50 cards, same order as `daily-plan.json`; a test checks them). If an English card changes, change its nine translations too. AI-translated, not yet read by native speakers; source names and key points stay in English.
- For autism, ADHD and Down syndrome the same idea is locked (Shahrokh: "until the doctor approves"): tab "Five minutes a day" on `/lab/<topic>`, `lab/special/<topic>-daily.json`, each card with Correct / Needs a change.
- Public claims must stay true: don't write "every answer", "real parents' questions" or "tested on hundreds" unless it is so, and say that named organizations haven't endorsed the site.

## Speed (31 Dec 2026)
- After the writer, the quality check and the source check run side by side; the source picker starts together with the router; a rewrite isn't judged a second time (that verdict never changed anything). The checkers and the router's analysis use `reasoning_effort: "low"`; the writer and the separate safety decision (`checkReferral`, side by side with the router; the more serious of the two counts) keep the default. If answers get worse, that is the first thing to undo.
- The writer starts when the router's analysis is in, without waiting for `checkReferral`; nothing is shown before that safety decision, and a doctor/911/988 result throws the written answer away (`realReply` / `writeAnswer`, tests check this).
- Measured live (about 21 s on average): analysis 9, safety decision 1.3, writing 3, checking 6, a rewrite 4 (needed about 4 times in 10). Tried without a gain, so removed: a writer that thinks less, and the analysis split into three calls side by side.
- After "it didn't work" the next answer must be a different kind of idea: `alreadySaid` lists the words to say already given, `repeatedPhrases` finds any run of five words from before and asks for one rewrite. In 8 test conversations (`tests/eval-again.json`) repeated phrases went from 4 conversations to none.

## Environment variables (names only; values live in Render)
`SESSION_SECRET`, `OPENAI_API_KEY`, `APP_BASE_URL`, `DB_PATH`, `NODE_ENV`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `RESEND_API_KEY`, `EMAIL_FROM`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`. Optional: `INSTAGRAM_ACCESS_TOKEN`, model, voice and `TWILIO_*` settings. See `.env.example`.

## Known open items
- Email sending domain: confirm parentswithlove.com is verified in Resend, then move `EMAIL_FROM` off `onboarding@resend.dev`.
- Instagram feed: needs an `INSTAGRAM_ACCESS_TOKEN` for Shahrokh's account.
- `render.yaml` is out of date compared with the real Render settings.
- The stray `pwl7-checklist-update.zip` in the repo root can be deleted.
