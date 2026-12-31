const Database = require("better-sqlite3");
const path = require("path");

// A single SQLite file holds everything. Fine for one small site's worth
// of users; if this ever needs to scale past that, swap this file for a
// Postgres client and keep the same function signatures below.
//
// DB_PATH lets a host with a persistent disk (e.g. Render) point this at a
// mounted volume so the file survives redeploys. Unset it and nothing
// changes from before — same relative data.sqlite next to the app.
const dbPath = process.env.DB_PATH || path.join(__dirname, "..", "data.sqlite");
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      google_id TEXT,
      facebook_id TEXT,
      token_version INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- One row per child we've learned about, per family.
    CREATE TABLE IF NOT EXISTS children (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      name TEXT,
      age INTEGER,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- One row per family: everything else we remember, as small
    -- structured lists rather than a full transcript.
    CREATE TABLE IF NOT EXISTS family_notes (
      user_id INTEGER PRIMARY KEY REFERENCES users(id),
      topics_discussed TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL DEFAULT '[]',
      last_message_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- One row per "rate this session" click: the assistant's self-critique
    -- of its own replies in that conversation, judged against both the
    -- pwl7 framework and general child development research. Used to spot
    -- patterns worth folding back into BASE_RULES in src/prompt.js.
    CREATE TABLE IF NOT EXISTS session_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      overall_score REAL,
      dimension_scores TEXT NOT NULL DEFAULT '{}',
      strengths TEXT NOT NULL DEFAULT '[]',
      concerns TEXT NOT NULL DEFAULT '[]',
      missed_opportunities TEXT NOT NULL DEFAULT '[]',
      suggested_prompt_changes TEXT NOT NULL DEFAULT '[]',
      message_count INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Small key/value store for admin-editable app config that needs to
    -- survive redeploys. Right now this holds one key, "base_rules" — an
    -- admin-set override of the BASE_RULES framework text in src/prompt.js
    -- — but the shape is generic so future admin-editable settings can
    -- reuse it without another migration.
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- A single-row (id always 1) queue of ONE auto-drafted update to the
    -- "Learned patterns" appendix of BASE_RULES (see src/prompt.js), built
    -- from session_reviews. This is a DRAFT only — it never touches the
    -- live prompt until an admin approves it via
    -- POST /api/admin/base-rules/pending-update/approve. Each new review
    -- with something worth folding in regenerates this row (merging into
    -- whatever's already pending) rather than queuing a growing list, so
    -- there's always at most one thing for the admin to review.
    CREATE TABLE IF NOT EXISTS base_rules_pending_update (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      learned_patterns_text TEXT NOT NULL DEFAULT '',
      change_summary TEXT NOT NULL DEFAULT '',
      source_review_ids TEXT NOT NULL DEFAULT '[]',
      review_count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Short-lived, single-use tokens for email verification and password
    -- reset (src/routes/auth.js, src/notifications.js). One table for both
    -- purposes (same "generic shape, reuse without another migration" idea
    -- as app_settings above) — "purpose" keeps the two from ever being
    -- interchangeable. token_hash stores sha256(token), never the raw
    -- token, so a leaked database row can't be replayed as a live link the
    -- way a leaked raw token could — the raw token only ever exists in the
    -- emailed link itself and the moment-of-lookup hash computed from it.
    CREATE TABLE IF NOT EXISTS auth_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      token_hash TEXT NOT NULL UNIQUE,
      purpose TEXT NOT NULL CHECK (purpose IN ('email_verify', 'password_reset')),
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_auth_tokens_user_purpose ON auth_tokens(user_id, purpose);

    -- Emails collected from the beta-signup landing page (public/index.html,
    -- POST /api/beta-signup — see src/routes/beta.js). Deliberately its own
    -- table rather than a row in "users": someone joining the waitlist
    -- hasn't created an account and shouldn't show up in user-facing counts
    -- or gain login access. Self-hosted for now per Avi's call — an admin
    -- exports/copies these into Mailchimp (or wherever) by hand for now;
    -- GET /api/admin/beta-signups?format=csv gives a ready-to-import file.
    CREATE TABLE IF NOT EXISTS beta_signups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Free-text submissions from the "Other" card in the "What it helps
    -- with" grid (public/index.html, POST /api/other-issue — see
    -- src/routes/other-issue.js). The visitor's question is run through the
    -- same getReply() pipeline as a real logged-in chat message (router ->
    -- generator -> validator, or DEMO_MODE) with an empty family state, so
    -- "reply" is the actual research-grounded answer shown back to them —
    -- not just a stored note. No account/email attached — anonymous by
    -- design. Reviewed by an admin in the dashboard's Overview tab, both as
    -- a signal for what topics to add next and to spot bad replies.
    -- "Did this help?" thumbs on homepage answers (library + chat box).
    -- Anonymous: no user id, no IP, no question text, just which answer
    -- and the vote. Added 17 Dec 2026; additive, safe to re-run.
    CREATE TABLE IF NOT EXISTS answer_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      ref TEXT,
      helpful INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS other_issue_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL,
      reply TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- One goal per family for the Tools screen's goal tracker (src/tools.js),
    -- with a JSON log of the last 30 daily check-ins: [{day, rating, note}].
    -- References users, so account deletion (src/routes/account.js) clears it.
    -- Library answers rewritten from the checked sources (Shahrokh, 30 Dec
    -- 2026). One row per library question id; the public library shows this
    -- answer instead of the written-in-advance one. No user data.
    CREATE TABLE IF NOT EXISTS library_grounded (
      id TEXT PRIMARY KEY,
      answer TEXT NOT NULL,
      studies TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Library questions that keep their old answer (they go to the doctor, no
    -- source fits, or the admin chose the old one), so the rewrite doesn't ask
    -- the AI about them again after every restart. No user data.
    CREATE TABLE IF NOT EXISTS library_kept (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Answers of the private autism, ADHD and Down syndrome chatbots that a doctor marked correct or
    -- in need of a change (Shahrokh, 30 Dec 2026). No user data.
    CREATE TABLE IF NOT EXISTS autism_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'parent',
      sources TEXT NOT NULL DEFAULT '[]',
      verdict TEXT NOT NULL,
      reviewer TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS family_goals (
      user_id INTEGER PRIMARY KEY REFERENCES users(id),
      goal_text TEXT NOT NULL,
      log TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // The reviews table started with autism only (30 Dec 2026). Additive.
  if (!db.prepare("PRAGMA table_info(autism_reviews)").all().some((c) => c.name === "topic")) db.exec("ALTER TABLE autism_reviews ADD COLUMN topic TEXT NOT NULL DEFAULT 'autism'");

  // Doctor review of the source-first library answers (30 Dec 2026). Additive.
  const lgCols = db.prepare("PRAGMA table_info(library_grounded)").all().map((c) => c.name);
  if (!lgCols.includes("review_status")) db.exec("ALTER TABLE library_grounded ADD COLUMN review_status TEXT NOT NULL DEFAULT 'published'");
  if (!lgCols.includes("reviewer")) db.exec("ALTER TABLE library_grounded ADD COLUMN reviewer TEXT");
  if (!lgCols.includes("review_note")) db.exec("ALTER TABLE library_grounded ADD COLUMN review_note TEXT");
  if (!lgCols.includes("reviewed_at")) db.exec("ALTER TABLE library_grounded ADD COLUMN reviewed_at TEXT");

  // Migration path for a users table created before social login existed
  // (password_hash was NOT NULL and there was no google_id/facebook_id).
  // Matters once a persistent disk is attached; a no-op on the current
  // ephemeral deploy since the table above is always created fresh there.
  const columns = db.prepare("PRAGMA table_info(users)").all().map((c) => c.name);
  if (!columns.includes("google_id")) {
    db.exec("ALTER TABLE users ADD COLUMN google_id TEXT");
  }
  if (!columns.includes("facebook_id")) {
    db.exec("ALTER TABLE users ADD COLUMN facebook_id TEXT");
  }
  // Lets an admin suspend an account (see src/routes/admin.js) without
  // deleting it — blocks both password and social login, and immediately
  // invalidates any session already in progress (see requireAuth).
  if (!columns.includes("suspended")) {
    db.exec("ALTER TABLE users ADD COLUMN suspended INTEGER NOT NULL DEFAULT 0");
  }
  // Bumped whenever a password changes (see src/routes/account.js) so every
  // other JWT already out there — on another device, in a stolen cookie —
  // stops working immediately instead of staying valid for up to 30 days.
  // Missing/old tokens are treated as version 0 (see requireAuth below), so
  // this migration doesn't invalidate anyone's existing session by itself.
  if (!columns.includes("token_version")) {
    db.exec("ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0");
  }
  // Whether this account's email has been proven (clicked a verification
  // link, or signed up via Google/Facebook — see social-auth.js, which
  // only ever links/creates an account once the provider itself confirms
  // the email). Existing PASSWORD accounts default to 0/unverified on this
  // migration — deliberately not backfilled, since there's no actual proof
  // for an account created before this column existed; the frontend's
  // "verify your email" banner + a one-click resend closes that gap for
  // anyone it affects, at no cost to already-verified new signups.
  //
  if (!columns.includes("email_verified")) {
    db.exec("ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0");
  }
  // Existing SOCIAL accounts are different: google_id/facebook_id being set
  // at all is itself already proof (findOrCreateSocialUser has always
  // required the provider's own emailVerified flag before ever linking or
  // creating an account, from well before the email_verified column
  // existed) — so those get backfilled to 1 here, rather than showing
  // every pre-existing Google/Facebook user a "verify your email" banner
  // for something already verified the whole time. Deliberately run
  // unconditionally (not nested in the `if` above) rather than only at the
  // moment the column is first added: a deploy that already ran that ALTER
  // TABLE once (e.g. this fix landing in a later deploy than the column
  // itself) still needs this backfill applied. Cheap and idempotent — a
  // plain UPDATE over a small table, safe to re-run every startup.
  db.exec("UPDATE users SET email_verified = 1 WHERE google_id IS NOT NULL OR facebook_id IS NOT NULL");

  // Migration path for a family_notes table created before conversations
  // were timestamped. Left NULL for existing rows (we genuinely don't know
  // when their last message was) rather than backfilling a guess.
  const familyNotesColumns = db.prepare("PRAGMA table_info(family_notes)").all().map((c) => c.name);
  if (!familyNotesColumns.includes("last_message_at")) {
    db.exec("ALTER TABLE family_notes ADD COLUMN last_message_at TEXT");
  }

  // Whether this account has been through (or explicitly skipped) the
  // new-parent intake wizard (public/app.js, POST /api/intake — see
  // src/routes/intake.js) — a short "who are your kids, what's going on"
  // form shown once right after signup so the very first chat reply
  // already has real context instead of starting cold. Backfilled to 1 for
  // every account that already existed at the moment this column is added
  // (inside this same `if`, not run unconditionally like email_verified's
  // backfill above) — the wizard is a first-run experience, not something
  // to retroactively nag existing parents with. Every brand-new signup
  // after this migration gets the column's own DEFAULT 0, no extra code
  // needed at the INSERT site in auth.js/social-auth.js.
  const usersColumnsForIntake = db.prepare("PRAGMA table_info(users)").all().map((c) => c.name);
  if (!usersColumnsForIntake.includes("has_completed_intake")) {
    db.exec("ALTER TABLE users ADD COLUMN has_completed_intake INTEGER NOT NULL DEFAULT 0");
    db.exec("UPDATE users SET has_completed_intake = 1");
  }
}

module.exports = { db, initDb };
