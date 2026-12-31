// Backs a second, independent "Design Mode" visual editor — this one for
// the marketing/landing page (public/index.html + public/landing.css)
// rather than the parent-facing app (public/app.html + public/styles.css,
// see src/design.js). Kept as a fully separate module/settings row/route
// set on purpose: landing.css was deliberately built with "zero dependency
// on the app's Design Mode override system" (see its header comment) so
// that editing one page's design can never collide with or accidentally
// touch the other's. Same architecture and conventions as src/design.js
// throughout, just pointed at a different page's tokens/fields/groups.
//
// Everything an admin saves here lives in ONE row of the existing generic
// app_settings key/value table, under the key "landing_design_settings".
// Shape:
//
//   {
//     theme:   { "--accent": "#c08a2e", "--font-display": "..." },
//     content: { "hero-headline-accent": "and when to say it." },
//     order:   { "landing-sections": ["chat-demo", "features", ...] },
//     hidden:  ["why-not-search"]
//   }
//
// Every key above is optional and additive — an empty {}/[] (or a missing
// key) just means "use the value already shipped in index.html/landing.css".
// A fresh deploy with no admin overrides yet renders byte-identical to
// today's shipped page.

const { db } = require("./db");

const LANDING_DESIGN_SETTINGS_KEY = "landing_design_settings";

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

// Curated so a font choice can never inject arbitrary CSS and never depends
// on a font this page doesn't already load — every option here is either
// one of the two self-hosted fonts in public/fonts/ that index.html
// loads (Libre Baskerville, PT Sans) or a safe, universally available system stack.
const ALLOWED_FONTS = [
  { value: "'Libre Baskerville', Georgia, 'Times New Roman', serif", label: "Libre Baskerville (default display)" },
  { value: "'PT Sans', -apple-system, sans-serif", label: "PT Sans (default body)" },
  { value: "Georgia, 'Times New Roman', serif", label: "Georgia (serif)" },
  { value: "-apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif", label: "System sans" },
  { value: "'Helvetica Neue', Arial, sans-serif", label: "Helvetica (sans)" },
  { value: "system-ui, -apple-system, sans-serif", label: "System UI (sans)" },
  { value: "'Courier New', ui-monospace, monospace", label: "Courier (monospace)" }
];
const ALLOWED_FONT_VALUES = new Set(ALLOWED_FONTS.map((f) => f.value));

// type "color" -> hex-validated. type "font" -> must be one of ALLOWED_FONTS.
// type "range" -> a bounded number; `unit` (default "") is appended so the
// saved value is a ready-to-use CSS value.
const ALLOWED_THEME_VARS = {
  "--navy": { label: "Headings & primary buttons", type: "color", group: "Colors" },
  "--accent": { label: "Accent (gold — eyebrows, links, nav CTA)", type: "color", group: "Colors" },
  "--accent-tint": { label: "Accent (tint, e.g. focus rings)", type: "color", group: "Colors" },
  "--bg": { label: "Page background", type: "color", group: "Colors" },
  "--surface": { label: "Card surface", type: "color", group: "Colors" },
  "--surface-sunken": { label: "Sunken surface (chat demo band)", type: "color", group: "Colors" },
  "--surface-alt": { label: "Alt tinted section background", type: "color", group: "Colors" },
  "--text": { label: "Body text", type: "color", group: "Colors" },
  "--muted": { label: "Muted text", type: "color", group: "Colors" },
  "--muted-light": { label: "Lighter muted text (notes, captions)", type: "color", group: "Colors" },
  "--border": { label: "Borders", type: "color", group: "Colors" },
  "--font-body": { label: "Body font", type: "font", group: "Fonts" },
  "--font-display": { label: "Heading font", type: "font", group: "Fonts" },
  "--max-width": {
    label: "Page width",
    type: "range",
    group: "Layout",
    min: 780,
    max: 1280,
    step: 20,
    unit: "px"
  }
};

// Every id here must match a real `data-editable="<id>"` attribute in
// public/index.html. Renders as plain textContent (never innerHTML) on the
// client, same convention as the app's editor. `attr` defaults to
// "textContent"; nothing on this page currently needs an attr-backed field.
const ALLOWED_EDITABLE = {
  // Nav
  "brand-parents": { label: "Brand name — \"Parents\"", maxLen: 40, group: "Nav & brand" },
  "brand-with": { label: "Brand name — \"with\"", maxLen: 20, group: "Nav & brand" },
  "brand-love": { label: "Brand name — \"Love\"", maxLen: 40, group: "Nav & brand" },
  "beta-pill": { label: "\"Beta\" pill", maxLen: 20, group: "Nav & brand" },
  "nav-login-link": { label: "\"Log in\" link", maxLen: 30, group: "Nav & brand" },
  "nav-cta": { label: "Nav \"Get beta access\" button", maxLen: 40, group: "Nav & brand" },

  // Hero
  "hero-eyebrow": { label: "\"Now in beta\" eyebrow", maxLen: 40, group: "Hero" },
  "hero-headline-plain": { label: "Headline (first part)", maxLen: 80, group: "Hero" },
  "hero-headline-accent": { label: "Headline (highlighted part)", maxLen: 80, group: "Hero" },
  "hero-try-label": { label: "Chat box label in the hero", maxLen: 60, group: "Hero" },
  "hero-try-send-btn": { label: "Chat box \"Ask\" button in the hero", maxLen: 20, group: "Hero" },
  "hero-ask-btn": { label: "\"Ask your first question\" button", maxLen: 40, group: "Hero" },
  "practice-btn": { label: "Purple \"Practice a hard talk\" button", maxLen: 90, group: "Hero" },
  "practice-btn-desc": { label: "Text under the purple practice button", maxLen: 300, group: "Hero" },
  "practice-title": { label: "Title", maxLen: 60, group: "Practice a hard talk" },
  "practice-hint": { label: "Intro line", maxLen: 200, group: "Practice a hard talk" },
  "practice-sit-label": { label: "\"Situation\" label", maxLen: 30, group: "Practice a hard talk" },
  "practice-age-label": { label: "\"Child's age\" label", maxLen: 30, group: "Practice a hard talk" },
  "practice-note": { label: "\"Imagined by AI\" note", maxLen: 400, group: "Practice a hard talk" },
  "practice-res": { label: "\"Research behind this practice\" label", maxLen: 60, group: "Practice a hard talk" },
  "practice-start": { label: "\"Start practice\" button", maxLen: 40, group: "Practice a hard talk" },
  "practice-fb": { label: "\"Finish and get feedback\" button", maxLen: 40, group: "Practice a hard talk" },
  "practice-ai-note": { label: "\"Practicing with an AI\" note", maxLen: 250, group: "Practice a hard talk" },
  "hero-trust-line": { label: "Trust line under the headline", maxLen: 120, group: "Hero" },
  "hero-beta-label": { label: "Beta signup line in the hero", maxLen: 150, group: "Hero" },
  "hero-topics-note": { label: "New topics line (under the sample questions)", maxLen: 200, group: "Real questions" },
  "hero-tools-note": { label: "New family tools line (under the sample questions)", maxLen: 200, group: "Real questions" },
  "hero-cta-btn": { label: "Hero signup button", maxLen: 40, group: "Hero" },
  "hero-signup-note": { label: "Hero signup note", maxLen: 150, group: "Hero" },

  // Real parenting questions
  "sample-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "Real questions" },
  "sample-heading-v2": { label: "Heading", maxLen: 120, group: "Real questions" },
  "sample-subheading": { label: "Subheading", maxLen: 300, group: "Real questions" },
  "sample-q1": { label: "Question 1", maxLen: 120, group: "Real questions" },
  "sample-q2": { label: "Question 2", maxLen: 120, group: "Real questions" },
  "sample-q3": { label: "Question 3", maxLen: 120, group: "Real questions" },
  "sample-q4": { label: "Question 4", maxLen: 120, group: "Real questions" },
  "sample-q5": { label: "Question 5", maxLen: 120, group: "Real questions" },
  "sample-q6": { label: "Question 6", maxLen: 120, group: "Real questions" },
  "sample-ask-btn": { label: "\"Ask your own question\" button", maxLen: 50, group: "Real questions" },
  "keep-going-heading": { label: "Heading", maxLen: 100, group: "Keep the conversation going" },
  "keep-going-body": { label: "Text", maxLen: 300, group: "Keep the conversation going" },
  "keep-going-cta-ai": { label: "Button label", maxLen: 60, group: "Keep the conversation going" },
  "keep-going-ai-note": { label: "\"You're chatting with an AI\" note", maxLen: 250, group: "Keep the conversation going" },

  // Understand your child
  "understand-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "Understand your child" },
  "understand-heading": { label: "Heading", maxLen: 120, group: "Understand your child" },
  "understand-intro": { label: "Description", maxLen: 400, group: "Understand your child" },
  "understand-intro-note": { label: "Description: \"not a diagnosis\" line", maxLen: 200, group: "Understand your child" },
  "understand-subheading": { label: "Subheading", maxLen: 300, group: "Understand your child" },
  "understand-1": { label: "Item 1", maxLen: 80, group: "Understand your child" },
  "understand-2": { label: "Item 2", maxLen: 80, group: "Understand your child" },
  "understand-3": { label: "Item 3", maxLen: 80, group: "Understand your child" },
  "understand-4": { label: "Item 4", maxLen: 80, group: "Understand your child" },
  "understand-5": { label: "Item 5", maxLen: 80, group: "Understand your child" },
  "understand-btn": { label: "\"Understand My Child\" button", maxLen: 40, group: "Understand your child" },

  // Trust (short research and credibility summary)
  "trust-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "Trust" },
  "trust-heading": { label: "Heading", maxLen: 120, group: "Trust" },
  "trust-1-title": { label: "Point 1 title", maxLen: 60, group: "Trust" },
  "trust-1-body": { label: "Point 1 text", maxLen: 250, group: "Trust" },
  "trust-2-title": { label: "Point 2 title", maxLen: 60, group: "Trust" },
  "trust-2-body": { label: "Point 2 text", maxLen: 250, group: "Trust" },
  "trust-3-title": { label: "Point 3 title", maxLen: 60, group: "Trust" },
  "trust-3-body": { label: "Point 3 text", maxLen: 250, group: "Trust" },
  "trust-4-title": { label: "Point 4 title", maxLen: 60, group: "Trust" },
  "trust-4-body": { label: "Point 4 text", maxLen: 250, group: "Trust" },
  "trust-5-title": { label: "Point 5 title", maxLen: 60, group: "Trust" },
  "trust-5-body": { label: "Point 5 text", maxLen: 250, group: "Trust" },
  "trust-privacy-title": { label: "\"What's saved\" title", maxLen: 80, group: "Trust" },
  "trust-privacy-1": { label: "\"What's saved\" line 1", maxLen: 250, group: "Trust" },
  "trust-privacy-2": { label: "\"What's saved\" line 2", maxLen: 250, group: "Trust" },
  "trust-privacy-3": { label: "\"What's saved\" line 3", maxLen: 250, group: "Trust" },
  "trust-honest": { label: "\"Not reviewed by a doctor yet\" note", maxLen: 400, group: "Trust" },
  "trust-research-link": { label: "\"See the research\" link", maxLen: 60, group: "Trust" },
  "trust-sources-link": { label: "\"All sources\" link", maxLen: 40, group: "Trust" },
  "trust-terms-link": { label: "\"Terms of Service\" link", maxLen: 40, group: "Trust" },
  "trust-privacy-link": { label: "\"Privacy policy\" link", maxLen: 40, group: "Trust" },

  // Why parents use it
  "why-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "Why parents use it" },
  "why-heading": { label: "Heading", maxLen: 120, group: "Why parents use it" },
  "why-subheading": { label: "Subheading", maxLen: 300, group: "Why parents use it" },
  "why-1-title": { label: "Card 1 title", maxLen: 60, group: "Why parents use it" },
  "why-1-body": { label: "Card 1 body", maxLen: 200, group: "Why parents use it" },
  "why-2-title": { label: "Card 2 title", maxLen: 60, group: "Why parents use it" },
  "why-2-body": { label: "Card 2 body", maxLen: 200, group: "Why parents use it" },
  "why-3-title": { label: "Card 3 title", maxLen: 60, group: "Why parents use it" },
  "why-3-body": { label: "Card 3 body", maxLen: 200, group: "Why parents use it" },
  "why-4-title": { label: "Card 4 title", maxLen: 60, group: "Why parents use it" },
  "why-4-body": { label: "Card 4 body", maxLen: 200, group: "Why parents use it" },
  "why-trust": { label: "Trust line", maxLen: 200, group: "Why parents use it" },

  // Try the chatbot
  "try-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "Try the chatbot" },
  "try-heading": { label: "Heading", maxLen: 120, group: "Try the chatbot" },
  "try-subheading": { label: "Subheading", maxLen: 300, group: "Try the chatbot" },
  "try-scope-note": { label: "Parenting-only note", maxLen: 300, group: "Try the chatbot" },
  "try-age-label": { label: "Child's age box label", maxLen: 60, group: "Try the chatbot" },
  "try-age-none": { label: "Child's age: not set", maxLen: 30, group: "Try the chatbot" },
  "try-age-under1": { label: "Child's age: under 1", maxLen: 30, group: "Try the chatbot" },
  "try-age-hint": { label: "Child's age box hint", maxLen: 120, group: "Try the chatbot" },
  "try-examples-label": { label: "Line above the example questions", maxLen: 120, group: "Try the chatbot" },
  "try-ex1": { label: "Example question 1", maxLen: 150, group: "Try the chatbot" },
  "try-ex2": { label: "Example question 2", maxLen: 150, group: "Try the chatbot" },
  "try-ex3": { label: "Example question 3", maxLen: 150, group: "Try the chatbot" },
  "try-ex4": { label: "Example question 4", maxLen: 150, group: "Try the chatbot" },
  "try-ex5": { label: "Example question 5", maxLen: 150, group: "Try the chatbot" },
  "try-ex6": { label: "Example question 6", maxLen: 150, group: "Try the chatbot" },
  "try-send-btn": { label: "\"Ask\" button", maxLen: 20, group: "Try the chatbot" },
  "crisis-988": { label: "988 crisis line note (shown under the chat boxes)", maxLen: 250, group: "Try the chatbot" },
  "mic-hint": { label: "\"Speak in 10 languages\" hint under the chat boxes", maxLen: 150, group: "Try the chatbot" },
  "mic-label": { label: "Microphone button (\"Speak your question\")", maxLen: 40, group: "Try the chatbot" },
  "mic-label-answer": { label: "Microphone button in the practice window", maxLen: 40, group: "Practice a hard talk" },
  "terms-gate-title": { label: "Title", maxLen: 60, group: "Terms agreement (before the first question)" },
  "terms-gate-body": { label: "Text", maxLen: 500, group: "Terms agreement (before the first question)" },
  "terms-gate-emergency": { label: "Emergency line", maxLen: 200, group: "Terms agreement (before the first question)" },
  "terms-gate-check": { label: "Checkbox text", maxLen: 120, group: "Terms agreement (before the first question)" },
  "terms-gate-terms-link": { label: "\"Read the Terms\" link", maxLen: 60, group: "Terms agreement (before the first question)" },
  "terms-gate-sources-link": { label: "\"See all our sources\" link", maxLen: 60, group: "Terms agreement (before the first question)" },
  "terms-gate-ok": { label: "\"Continue\" button", maxLen: 30, group: "Terms agreement (before the first question)" },
  "terms-gate-cancel": { label: "\"Not now\" button", maxLen: 30, group: "Terms agreement (before the first question)" },
  "fb-question": { label: "\"Did this help?\" label", maxLen: 40, group: "Question library" },
  "fb-thanks": { label: "Thank-you after feedback", maxLen: 80, group: "Question library" },
  "library-updated": { label: "\"Answers last updated\" line", maxLen: 150, group: "Question library" },
  "try-chips-label": { label: "\"Or tap a question to try\" label", maxLen: 60, group: "Hero" },
  "try-chip-1": { label: "Example question 1 (button text)", maxLen: 40, group: "Hero" },
  "try-chip-2": { label: "Example question 2 (button text)", maxLen: 40, group: "Hero" },
  "try-chip-3": { label: "Example question 3 (button text)", maxLen: 40, group: "Hero" },
  "story-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "Bedtime story" },
  "story-heading": { label: "Heading", maxLen: 100, group: "Bedtime story" },
  "story-subheading": { label: "Subheading", maxLen: 300, group: "Bedtime story" },
  "story-topic-label": { label: "\"What should the story help with?\" label", maxLen: 60, group: "Bedtime story" },
  "story-age-label": { label: "\"Child's age\" label", maxLen: 30, group: "Bedtime story" },
  "story-btn": { label: "\"Make the story\" button", maxLen: 40, group: "Bedtime story" },
  "story-note": { label: "Note under the story", maxLen: 200, group: "Bedtime story" },
  "stages-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "Is this normal? (stages)" },
  "stages-heading": { label: "Heading", maxLen: 80, group: "Is this normal? (stages)" },
  "stages-subheading": { label: "Subheading", maxLen: 200, group: "Is this normal? (stages)" },
  "stages-note": { label: "Note under the stages", maxLen: 300, group: "Is this normal? (stages)" },
  "stage-link": { label: "\"See questions for this age\" link", maxLen: 80, group: "Is this normal? (stages)" },
  "stage-1-label": { label: "Ages 1–3 button", maxLen: 30, group: "Is this normal? (stages)" },
  "stage-1-label-h": { label: "Ages 1–3 heading", maxLen: 40, group: "Is this normal? (stages)" },
  "stage-1-feel": { label: "Ages 1–3: what most children feel", maxLen: 400, group: "Is this normal? (stages)" },
  "stage-1-help": { label: "Ages 1–3: what usually helps", maxLen: 400, group: "Is this normal? (stages)" },
  "stage-2-label": { label: "Ages 3–6 button", maxLen: 30, group: "Is this normal? (stages)" },
  "stage-2-label-h": { label: "Ages 3–6 heading", maxLen: 40, group: "Is this normal? (stages)" },
  "stage-2-feel": { label: "Ages 3–6: what most children feel", maxLen: 400, group: "Is this normal? (stages)" },
  "stage-2-help": { label: "Ages 3–6: what usually helps", maxLen: 400, group: "Is this normal? (stages)" },
  "stage-3-label": { label: "Ages 6–9 button", maxLen: 30, group: "Is this normal? (stages)" },
  "stage-3-label-h": { label: "Ages 6–9 heading", maxLen: 40, group: "Is this normal? (stages)" },
  "stage-3-feel": { label: "Ages 6–9: what most children feel", maxLen: 400, group: "Is this normal? (stages)" },
  "stage-3-help": { label: "Ages 6–9: what usually helps", maxLen: 400, group: "Is this normal? (stages)" },
  "stage-4-label": { label: "Ages 9–12 button", maxLen: 30, group: "Is this normal? (stages)" },
  "stage-4-label-h": { label: "Ages 9–12 heading", maxLen: 40, group: "Is this normal? (stages)" },
  "stage-4-feel": { label: "Ages 9–12: what most children feel", maxLen: 400, group: "Is this normal? (stages)" },
  "stage-4-help": { label: "Ages 9–12: what usually helps", maxLen: 400, group: "Is this normal? (stages)" },
  "stage-5-label": { label: "Ages 13–18 button", maxLen: 30, group: "Is this normal? (stages)" },
  "stage-5-label-h": { label: "Ages 13–18 heading", maxLen: 40, group: "Is this normal? (stages)" },
  "stage-5-feel": { label: "Ages 13–18: what most children feel", maxLen: 400, group: "Is this normal? (stages)" },
  "stage-5-help": { label: "Ages 13–18: what usually helps", maxLen: 400, group: "Is this normal? (stages)" },
  "voice-talk-btn": { label: "\"Talk with the chatbot out loud\" button", maxLen: 60, group: "Try the chatbot" },
  "voice-practice-btn": { label: "\"Practice out loud\" button", maxLen: 40, group: "Practice a hard talk" },
  "voice-end-btn": { label: "\"End\" button on the voice bar", maxLen: 20, group: "Try the chatbot" },
  "ha-heading": { label: "Home: find help by age heading", maxLen: 80, group: "Home: by age" },
  "ha-baby": { label: "Home age button: Babies", maxLen: 24, group: "Home: by age" },
  "ha-baby-range": { label: "Home age button: Babies ages", maxLen: 16, group: "Home: by age" },
  "ha-toddler": { label: "Home age button: Toddlers", maxLen: 24, group: "Home: by age" },
  "ha-toddler-range": { label: "Home age button: Toddlers ages", maxLen: 16, group: "Home: by age" },
  "ha-preschool": { label: "Home age button: Preschool", maxLen: 24, group: "Home: by age" },
  "ha-preschool-range": { label: "Home age button: Preschool ages", maxLen: 16, group: "Home: by age" },
  "ha-school_age": { label: "Home age button: School age", maxLen: 24, group: "Home: by age" },
  "ha-school_age-range": { label: "Home age button: School age ages", maxLen: 16, group: "Home: by age" },
  "ha-teen": { label: "Home age button: Teens", maxLen: 24, group: "Home: by age" },
  "ha-teen-range": { label: "Home age button: Teens ages", maxLen: 16, group: "Home: by age" },
  "chat-mode-ask": { label: "Chatbot page: Ask a Question switch", maxLen: 30, group: "Chatbot page" },
  "chat-mode-understand": { label: "Chatbot page: Understand My Child switch", maxLen: 30, group: "Chatbot page" },
  "chat-mode-new": { label: "Chatbot page: New Conversation button", maxLen: 30, group: "Chatbot page" },
  "no-signup": { label: "Under the question box: no sign-up line", maxLen: 80, group: "Question box" },
  "pnav-home": { label: "Menu: Home", maxLen: 40, group: "Page menu" },
  "pnav-home-short": { label: "Menu on phones: Home", maxLen: 20, group: "Page menu" },
  "pnav-chat-short": { label: "Menu on phones: AI Parenting Chatbot", maxLen: 20, group: "Page menu" },
  "pnav-library-short": { label: "Menu on phones: Question Library", maxLen: 20, group: "Page menu" },
  "pnav-understand-short": { label: "Menu on phones: Understand Your Child", maxLen: 20, group: "Page menu" },
  "pnav-practice-short": { label: "Menu on phones: Practice Parenting", maxLen: 20, group: "Page menu" },
  "pnav-stories-short": { label: "Menu on phones: Bedtime Stories", maxLen: 20, group: "Page menu" },
  "pnav-research-short": { label: "Menu on phones: Research & Trust", maxLen: 20, group: "Page menu" },
  "pnav-chat": { label: "Menu: AI Parenting Chatbot", maxLen: 40, group: "Page menu" },
  "pnav-library": { label: "Menu: Question Library", maxLen: 40, group: "Page menu" },
  "pnav-understand": { label: "Menu: Understand Your Child", maxLen: 40, group: "Page menu" },
  "pnav-practice": { label: "Menu: Practice Parenting", maxLen: 40, group: "Page menu" },
  "pnav-stories": { label: "Menu: Bedtime Stories", maxLen: 40, group: "Page menu" },
  "pnav-research": { label: "Menu: Research & Trust", maxLen: 40, group: "Page menu" },
  "ph-chat-eyebrow": { label: "AI Parenting Chatbot page: eyebrow", maxLen: 40, group: "Page headers" },
  "ph-chat-title": { label: "AI Parenting Chatbot page: title", maxLen: 100, group: "Page headers" },
  "ph-chat-sub": { label: "AI Parenting Chatbot page: subtitle", maxLen: 250, group: "Page headers" },
  "hc-chat-title": { label: "Home card: AI Parenting Chatbot title", maxLen: 40, group: "Home cards" },
  "hc-chat-text": { label: "Home card: AI Parenting Chatbot text", maxLen: 200, group: "Home cards" },
  "ph-library-eyebrow": { label: "Question Library page: eyebrow", maxLen: 40, group: "Page headers" },
  "ph-library-title": { label: "Question Library page: title", maxLen: 100, group: "Page headers" },
  "ph-library-sub": { label: "Question Library page: subtitle", maxLen: 250, group: "Page headers" },
  "hc-library-title": { label: "Home card: Question Library title", maxLen: 40, group: "Home cards" },
  "hc-library-text": { label: "Home card: Question Library text", maxLen: 200, group: "Home cards" },
  "ph-understand-eyebrow": { label: "Understand Your Child page: eyebrow", maxLen: 40, group: "Page headers" },
  "ph-understand-title": { label: "Understand Your Child page: title", maxLen: 100, group: "Page headers" },
  "ph-understand-sub": { label: "Understand Your Child page: subtitle", maxLen: 250, group: "Page headers" },
  "hc-understand-title": { label: "Home card: Understand Your Child title", maxLen: 40, group: "Home cards" },
  "hc-understand-text": { label: "Home card: Understand Your Child text", maxLen: 200, group: "Home cards" },
  "ph-practice-eyebrow": { label: "Practice Parenting page: eyebrow", maxLen: 40, group: "Page headers" },
  "ph-practice-title": { label: "Practice Parenting page: title", maxLen: 100, group: "Page headers" },
  "ph-practice-sub": { label: "Practice Parenting page: subtitle", maxLen: 250, group: "Page headers" },
  "hc-practice-title": { label: "Home card: Practice Parenting title", maxLen: 40, group: "Home cards" },
  "hc-practice-text": { label: "Home card: Practice Parenting text", maxLen: 200, group: "Home cards" },
  "ph-stories-eyebrow": { label: "Bedtime Stories page: eyebrow", maxLen: 40, group: "Page headers" },
  "ph-stories-title": { label: "Bedtime Stories page: title", maxLen: 100, group: "Page headers" },
  "ph-stories-sub": { label: "Bedtime Stories page: subtitle", maxLen: 250, group: "Page headers" },
  "hc-stories-title": { label: "Home card: Bedtime Stories title", maxLen: 40, group: "Home cards" },
  "hc-stories-text": { label: "Home card: Bedtime Stories text", maxLen: 200, group: "Home cards" },
  "ph-daily-eyebrow": { label: "Five Minutes a Day page: eyebrow", maxLen: 40, group: "Page headers" },
  "ph-daily-title": { label: "Five Minutes a Day page: title", maxLen: 100, group: "Page headers" },
  "ph-daily-sub": { label: "Five Minutes a Day page: subtitle", maxLen: 250, group: "Page headers" },
  "hc-daily-title": { label: "Home card: Five Minutes a Day title", maxLen: 40, group: "Home cards" },
  "hc-daily-text": { label: "Home card: Five Minutes a Day text", maxLen: 200, group: "Home cards" },
  "daily-subheading": { label: "Introduction", maxLen: 300, group: "Five Minutes a Day" },
  "daily-age-label": { label: "Age label", maxLen: 40, group: "Five Minutes a Day" },
  "daily-back-label": { label: "How did it go question", maxLen: 60, group: "Five Minutes a Day" },
  "daily-good": { label: "Button: went well", maxLen: 40, group: "Five Minutes a Day" },
  "daily-hard": { label: "Button: was hard", maxLen: 40, group: "Five Minutes a Day" },
  "daily-skip": { label: "Button: didn't do it", maxLen: 40, group: "Five Minutes a Day" },
  "daily-note": { label: "Note under the card", maxLen: 500, group: "Five Minutes a Day" },
  "ph-research-eyebrow": { label: "Research & Trust page: eyebrow", maxLen: 40, group: "Page headers" },
  "ph-research-title": { label: "Research & Trust page: title", maxLen: 100, group: "Page headers" },
  "ph-research-sub": { label: "Research & Trust page: subtitle", maxLen: 250, group: "Page headers" },
  "hc-research-title": { label: "Home card: Research & Trust title", maxLen: 40, group: "Home cards" },
  "hc-research-text": { label: "Home card: Research & Trust text", maxLen: 200, group: "Home cards" },
  "hc-heading": { label: "Home cards heading", maxLen: 80, group: "Home cards" },
  "hc-subheading": { label: "Home cards subheading", maxLen: 200, group: "Home cards" },
  "ht-heading": { label: "Home: research section heading", maxLen: 90, group: "Home: research" },
  "ht-body": { label: "Home: research section text", maxLen: 400, group: "Home: research" },
  "ht-safety": { label: "Home trust note: emergency line", maxLen: 200, group: "Home trust note" },
  "ht-link": { label: "Home trust note: link", maxLen: 80, group: "Home trust note" },
  "keep-going-cta-continue": { label: "Home: \"Continue the Conversation\" button", maxLen: 50, group: "Keep the conversation going" },
  "pp-step-1-title": { label: "Practice step 1 title", maxLen: 40, group: "Practice a hard talk" },
  "pp-step-1": { label: "Practice step 1 text", maxLen: 120, group: "Practice a hard talk" },
  "pp-step-2-title": { label: "Practice step 2 title", maxLen: 40, group: "Practice a hard talk" },
  "pp-step-2": { label: "Practice step 2 text", maxLen: 120, group: "Practice a hard talk" },
  "pp-step-3-title": { label: "Practice step 3 title", maxLen: 40, group: "Practice a hard talk" },
  "pp-step-3": { label: "Practice step 3 text", maxLen: 120, group: "Practice a hard talk" },
  "rs-heading": { label: "Review status: heading", maxLen: 80, group: "Research & Trust" },
  "rs-body": { label: "Review status: text", maxLen: 500, group: "Research & Trust" },
  "rs-privacy": { label: "Review status: privacy link", maxLen: 40, group: "Research & Trust" },
  "rs-terms": { label: "Review status: terms link", maxLen: 40, group: "Research & Trust" },
  "rs-sources": { label: "Review status: sources link", maxLen: 40, group: "Research & Trust" },
  "try-note": { label: "Privacy and safety note under the box", maxLen: 400, group: "Try the chatbot" },

  "brain-mode-title": { label: "\"Understand my child\" mode: title", maxLen: 80, group: "Try the chatbot" },
  "brain-mode-text": { label: "\"Understand my child\" mode: explanation", maxLen: 400, group: "Try the chatbot" },
  "brain-mode-off-btn": { label: "\"Understand my child\" mode: button to turn it off", maxLen: 50, group: "Try the chatbot" },

  // Question library
  "library-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "Question library" },
  "library-heading-356": { label: "Heading", maxLen: 120, group: "Question library" },
  "library-subheading-356": { label: "Subheading", maxLen: 300, group: "Question library" },
  "library-cats-heading": { label: "\"Browse by category\" heading", maxLen: 60, group: "Question library" },
  "library-loading": { label: "\"Loading questions\" text", maxLen: 60, group: "Question library" },
  "library-more-questions-btn": { label: "\"Show more\" button", maxLen: 30, group: "Question library" },
  "library-checked-heading": { label: "\"How these answers were checked\" heading", maxLen: 80, group: "Question library" },
  "library-checked-1": { label: "How checked: paragraph 1", maxLen: 500, group: "Question library" },
  "library-checked-2": { label: "How checked: paragraph 2", maxLen: 600, group: "Question library" },
  "library-checked-3": { label: "How checked: paragraph 3", maxLen: 400, group: "Question library" },

  // Research list
  "research-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "Research list" },
  "research-heading": { label: "Heading", maxLen: 120, group: "Research list" },
  "research-subheading": { label: "Subheading", maxLen: 300, group: "Research list" },

  // See it in action
  "chat-demo-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "See it in action" },
  "chat-demo-heading": { label: "Heading", maxLen: 120, group: "See it in action" },
  "chat-demo-body": { label: "Paragraph", maxLen: 300, group: "See it in action" },
  "chat-demo-cta-btn": { label: "CTA button", maxLen: 40, group: "See it in action" },
  "chat-demo-link": { label: "\"How it works\" link", maxLen: 40, group: "See it in action" },
  "chat-demo-msg-1": { label: "Chat bubble 1 (parent)", maxLen: 150, group: "See it in action" },
  "chat-demo-msg-2": { label: "Chat bubble 2 (assistant)", maxLen: 200, group: "See it in action" },
  "chat-demo-msg-3": { label: "Chat bubble 3 (parent)", maxLen: 150, group: "See it in action" },

  // App demo
  "app-demo-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "App demo" },
  "app-demo-heading": { label: "Heading", maxLen: 120, group: "App demo" },
  "app-demo-subheading": { label: "Subheading", maxLen: 300, group: "App demo" },
  "app-demo-caption-1-title": { label: "Home screen caption title", maxLen: 60, group: "App demo" },
  "app-demo-caption-1-body": { label: "Home screen caption body", maxLen: 200, group: "App demo" },
  "app-demo-caption-2-title": { label: "Chat screen caption title", maxLen: 60, group: "App demo" },
  "app-demo-caption-2-body": { label: "Chat screen caption body", maxLen: 200, group: "App demo" },
  "app-demo-caption-3-title": { label: "Memory screen caption title", maxLen: 60, group: "App demo" },
  "app-demo-caption-3-body": { label: "Memory screen caption body", maxLen: 200, group: "App demo" },
  "app-demo-cta-btn": { label: "\"Get beta access\" button", maxLen: 40, group: "App demo" },
  "app-demo-try-btn": { label: "\"Try the live demo\" button", maxLen: 40, group: "App demo" },
  "app-demo-note": { label: "Note under the buttons", maxLen: 150, group: "App demo" },

  // What it helps with
  "features-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "What it helps with" },
  "features-heading": { label: "Heading", maxLen: 120, group: "What it helps with" },
  "feature-sibling-title": { label: "Card 1 title", maxLen: 60, group: "What it helps with" },
  "feature-sibling-body": { label: "Card 1 description", maxLen: 200, group: "What it helps with" },
  "feature-bedtime-title": { label: "Card 2 title", maxLen: 60, group: "What it helps with" },
  "feature-bedtime-body": { label: "Card 2 description", maxLen: 200, group: "What it helps with" },
  "feature-tantrums-title": { label: "Card 3 title", maxLen: 60, group: "What it helps with" },
  "feature-tantrums-body": { label: "Card 3 description", maxLen: 200, group: "What it helps with" },
  "feature-screen-title": { label: "Card 4 title", maxLen: 60, group: "What it helps with" },
  "feature-screen-body": { label: "Card 4 description", maxLen: 200, group: "What it helps with" },
  "feature-picky-eating-title": { label: "Card 5 title", maxLen: 60, group: "What it helps with" },
  "feature-picky-eating-body": { label: "Card 5 description", maxLen: 200, group: "What it helps with" },
  "feature-separation-anxiety-title": { label: "Card 6 title", maxLen: 60, group: "What it helps with" },
  "feature-separation-anxiety-body": { label: "Card 6 description", maxLen: 200, group: "What it helps with" },
  "feature-backtalk-title": { label: "Card 7 title", maxLen: 60, group: "What it helps with" },
  "feature-backtalk-body": { label: "Card 7 description", maxLen: 200, group: "What it helps with" },
  "feature-listening-title": { label: "Card 8 title", maxLen: 60, group: "What it helps with" },
  "feature-listening-body": { label: "Card 8 description", maxLen: 200, group: "What it helps with" },
  "feature-honesty-title": { label: "Card 9 title", maxLen: 60, group: "What it helps with" },
  "feature-honesty-body": { label: "Card 9 description", maxLen: 200, group: "What it helps with" },
  "feature-school-age-anger-title": { label: "Card 10 title", maxLen: 60, group: "What it helps with" },
  "feature-school-age-anger-body": { label: "Card 10 description", maxLen: 200, group: "What it helps with" },
  "feature-worry-title": { label: "Card 11 title", maxLen: 60, group: "What it helps with" },
  "feature-worry-body": { label: "Card 11 description", maxLen: 200, group: "What it helps with" },
  "feature-bullying-title": { label: "Card 12 title", maxLen: 60, group: "What it helps with" },
  "feature-bullying-body": { label: "Card 12 description", maxLen: 200, group: "What it helps with" },
  "feature-social-media-title": { label: "Card 13 title", maxLen: 60, group: "What it helps with" },
  "feature-social-media-body": { label: "Card 13 description", maxLen: 200, group: "What it helps with" },
  "feature-homework-title": { label: "Card 14 title", maxLen: 60, group: "What it helps with" },
  "feature-homework-body": { label: "Card 14 description", maxLen: 200, group: "What it helps with" },
  "feature-other-title": { label: "\"Other\" card title", maxLen: 60, group: "What it helps with" },
  "feature-other-body": { label: "\"Other\" card description", maxLen: 200, group: "What it helps with" },
  "feature-other-submit-btn": { label: "\"Other\" card submit button", maxLen: 40, group: "What it helps with" },

  // How it works
  "steps-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "How it works" },
  "steps-heading": { label: "Heading", maxLen: 120, group: "How it works" },
  "steps-subheading": { label: "Subheading", maxLen: 200, group: "How it works" },
  "step-1-label": { label: "Step 1 label", maxLen: 60, group: "How it works" },
  "step-1-body": { label: "Step 1 description", maxLen: 200, group: "How it works" },
  "step-2-label": { label: "Step 2 label", maxLen: 60, group: "How it works" },
  "step-2-body": { label: "Step 2 description", maxLen: 200, group: "How it works" },
  "step-3-label": { label: "Step 3 label", maxLen: 60, group: "How it works" },
  "step-3-body": { label: "Step 3 description", maxLen: 200, group: "How it works" },
  "step-4-label": { label: "Step 4 label", maxLen: 60, group: "How it works" },
  "step-4-body": { label: "Step 4 description", maxLen: 200, group: "How it works" },
  "step-5-label": { label: "Step 5 label", maxLen: 60, group: "How it works" },
  "step-5-body": { label: "Step 5 description", maxLen: 200, group: "How it works" },
  "step-6-label": { label: "Step 6 label", maxLen: 60, group: "How it works" },
  "step-6-body": { label: "Step 6 description", maxLen: 200, group: "How it works" },

  // Why not just search it
  "compare-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "Why not just search it" },
  "compare-heading": { label: "Heading", maxLen: 120, group: "Why not just search it" },
  "compare-negative-label": { label: "Negative column label", maxLen: 40, group: "Why not just search it" },
  "compare-negative-1": { label: "Negative item 1", maxLen: 150, group: "Why not just search it" },
  "compare-negative-2": { label: "Negative item 2", maxLen: 150, group: "Why not just search it" },
  "compare-negative-3": { label: "Negative item 3", maxLen: 150, group: "Why not just search it" },
  "compare-negative-4": { label: "Negative item 4", maxLen: 150, group: "Why not just search it" },
  "compare-positive-label": { label: "Positive column label", maxLen: 40, group: "Why not just search it" },
  "compare-positive-1": { label: "Positive item 1", maxLen: 150, group: "Why not just search it" },
  "compare-positive-2": { label: "Positive item 2", maxLen: 150, group: "Why not just search it" },
  "compare-positive-3": { label: "Positive item 3", maxLen: 150, group: "Why not just search it" },
  "compare-positive-4": { label: "Positive item 4", maxLen: 150, group: "Why not just search it" },

  // Privacy
  "privacy-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "Privacy" },
  "privacy-heading": { label: "Heading", maxLen: 120, group: "Privacy" },
  "privacy-secure-title": { label: "Card 1 title", maxLen: 60, group: "Privacy" },
  "privacy-secure-body": { label: "Card 1 description", maxLen: 200, group: "Privacy" },
  "privacy-memory-title": { label: "Card 2 title", maxLen: 60, group: "Privacy" },
  "privacy-memory-body": { label: "Card 2 description", maxLen: 200, group: "Privacy" },
  "privacy-control-title": { label: "Card 3 title", maxLen: 60, group: "Privacy" },
  "privacy-control-body": { label: "Card 3 description", maxLen: 200, group: "Privacy" },
  "privacy-facts-title-v2": { label: "Card 4 title", maxLen: 60, group: "Privacy" },
  "privacy-facts-body-v2": { label: "Card 4 description", maxLen: 200, group: "Privacy" },

  // Sources
  "sources-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "Research credibility" },
  "sources-heading": { label: "Heading", maxLen: 120, group: "Research credibility" },
  "sources-subheading": { label: "Subheading", maxLen: 200, group: "Research credibility" },
  "sources-disclaimer": { label: "Logo disclaimer", maxLen: 220, group: "Research credibility" },
  "instagram-eyebrow": { label: "Eyebrow label", maxLen: 40, group: "Instagram feed" },
  "instagram-heading": { label: "Heading", maxLen: 120, group: "Instagram feed" },
  "instagram-subheading": { label: "Subheading", maxLen: 200, group: "Instagram feed" },
  "instagram-follow-btn": { label: "Follow button", maxLen: 40, group: "Instagram feed" },
  "instagram-modal-link": { label: "Popup: link to the post on Instagram", maxLen: 40, group: "Instagram feed" },

  // Final CTA
  "final-cta-heading": { label: "Heading", maxLen: 120, group: "Final signup" },
  "final-cta-body": { label: "Paragraph", maxLen: 300, group: "Final signup" },
  "final-cta-btn": { label: "Button", maxLen: 40, group: "Final signup" },
  "final-cta-note": { label: "Note under button", maxLen: 150, group: "Final signup" },

  // Footer
  "footer-copyright": { label: "Copyright line", maxLen: 80, group: "Footer" },
  "footer-sources-link": { label: "\"Sources\" link", maxLen: 30, group: "Footer" },
  "footer-terms-link": { label: "\"Terms of Service\" link", maxLen: 40, group: "Footer" },
  "footer-privacy-link": { label: "\"Privacy\" link", maxLen: 30, group: "Footer" },
  "footer-login-link": { label: "\"Already in the beta?\" link", maxLen: 60, group: "Footer" }
};

// Every group must match a real `data-reorder-group="<group>"` container in
// public/index.html, whose direct children carry `data-reorder-id` values
// drawn from exactly this item list.
const ALLOWED_REORDER_GROUPS = {
  "landing-sections": {
    label: "Page sections (between the hero and the final signup)",
    items: [
      { id: "understand", label: "Understand your child" },
      { id: "stages", label: "Is this normal? (emotional stages)" },
      { id: "help-story", label: "Bedtime story for a hard moment" },
      { id: "try-it", label: "Try the chatbot" },
      { id: "library", label: "Question library (192 questions)" },
      { id: "trust", label: "Trust: research and love (short)" },
      { id: "sample-questions", label: "Real parenting questions" },
      { id: "why-parents", label: "Why parents use it" },
      { id: "research", label: "Research list" },
      { id: "chat-demo", label: "See it in action" },
      { id: "app-demo", label: "App demo (screens)" },
      { id: "features", label: "What it helps with" },
      { id: "how-it-works", label: "How it works (six steps)" },
      { id: "why-not-search", label: "Why not just search it" },
      { id: "privacy", label: "Privacy & safety" },
      { id: "sources", label: "Research credibility" },
      { id: "instagram", label: "Instagram feed (founder)" }
    ]
  },
  "feature-cards": {
    label: "\"What it helps with\" cards",
    items: [
      { id: "sibling", label: "Sibling conflict" },
      { id: "bedtime", label: "Bedtime battles" },
      { id: "tantrums", label: "Tantrums" },
      { id: "screen-time", label: "Screen time" },
      { id: "picky-eating", label: "Picky eating" },
      { id: "separation-anxiety", label: "Separation anxiety" },
      { id: "backtalk", label: "Backtalk & defiance" },
      { id: "listening", label: "Listening & following directions" },
      { id: "honesty", label: "Lying & honesty" },
      { id: "school-age-anger", label: "Anger & big emotions" },
      { id: "worry", label: "Anxiety & worry" },
      { id: "bullying", label: "Bullying" },
      { id: "social-media", label: "Social media & online safety" },
      { id: "homework", label: "Homework & motivation" },
      { id: "other", label: "Other (free-text submission card)" }
    ]
  },
  "privacy-cards": {
    label: "Privacy cards",
    items: [
      { id: "secure", label: "Secure by default" },
      { id: "memory", label: "Deliberately limited memory" },
      { id: "control", label: "Full control, always" },
      { id: "facts", label: "Never invents facts" }
    ]
  }
};

// A section can be hidden entirely, in addition to being reordered — only
// the discretionary content sections qualify (not the hero, final signup,
// nav, or footer, which are structural/always-on). Deliberately the same
// id set as the "landing-sections" reorder group above.
const HIDEABLE_SECTION_IDS = ALLOWED_REORDER_GROUPS["landing-sections"].items.map((i) => i.id);

function emptySettings() {
  return { theme: {}, content: {}, order: {}, hidden: [] };
}

// A saved order only lists the ids that existed when it was saved. When a
// new item is added to a group later (e.g. the Instagram section), slot it
// in right after its default predecessor instead of letting the frontend's
// append-in-saved-order logic shove it to the top of the group — and drop
// ids that no longer exist, so the admin reorder UI stays a valid
// permutation.
function normalizeOrder(order) {
  const out = {};
  Object.keys(order).forEach((group) => {
    const def = ALLOWED_REORDER_GROUPS[group];
    if (!def || !Array.isArray(order[group])) return;
    const defaults = def.items.map((i) => i.id);
    const result = order[group].filter((id, i, arr) => defaults.includes(id) && arr.indexOf(id) === i);
    defaults.forEach((id, idx) => {
      if (result.includes(id)) return;
      const prev = defaults.slice(0, idx).reverse().find((p) => result.includes(p));
      result.splice(prev ? result.indexOf(prev) + 1 : 0, 0, id);
    });
    out[group] = result;
  });
  return out;
}

function getDesignSettings() {
  const row = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(LANDING_DESIGN_SETTINGS_KEY);
  if (!row || !row.value) return emptySettings();
  try {
    const parsed = JSON.parse(row.value);
    return {
      theme: (parsed && typeof parsed.theme === "object" && parsed.theme) || {},
      content: (parsed && typeof parsed.content === "object" && parsed.content) || {},
      order: normalizeOrder((parsed && typeof parsed.order === "object" && parsed.order) || {}),
      hidden: (parsed && Array.isArray(parsed.hidden) && parsed.hidden) || []
    };
  } catch (err) {
    return emptySettings();
  }
}

function saveDesignSettings(settings) {
  db.prepare(
    "INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, datetime('now')) " +
      "ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')"
  ).run(LANDING_DESIGN_SETTINGS_KEY, JSON.stringify(settings));
  return settings;
}

function getSchema() {
  return {
    themeVars: Object.keys(ALLOWED_THEME_VARS).map((name) => {
      const def = ALLOWED_THEME_VARS[name];
      const field = { name, label: def.label, type: def.type, group: def.group || "" };
      if (def.type === "range") {
        field.min = def.min;
        field.max = def.max;
        field.step = def.step;
        field.unit = def.unit || "";
      }
      return field;
    }),
    fonts: ALLOWED_FONTS,
    editableFields: Object.keys(ALLOWED_EDITABLE).map((id) => ({
      id,
      label: ALLOWED_EDITABLE[id].label,
      maxLen: ALLOWED_EDITABLE[id].maxLen,
      group: ALLOWED_EDITABLE[id].group || "",
      attr: ALLOWED_EDITABLE[id].attr || "textContent"
    })),
    reorderGroups: ALLOWED_REORDER_GROUPS,
    hideableSections: HIDEABLE_SECTION_IDS.map((id) => {
      const item = ALLOWED_REORDER_GROUPS["landing-sections"].items.find((i) => i.id === id);
      return { id, label: item ? item.label : id };
    })
  };
}

function getDesignPayload() {
  return { settings: getDesignSettings(), schema: getSchema() };
}

function updateTheme(varsPatch) {
  if (!varsPatch || typeof varsPatch !== "object" || Array.isArray(varsPatch)) {
    return { error: "Expected { vars: { \"--name\": value, ... } }." };
  }
  const settings = getDesignSettings();
  const nextTheme = Object.assign({}, settings.theme);

  for (const key of Object.keys(varsPatch)) {
    const def = ALLOWED_THEME_VARS[key];
    if (!def) return { error: `"${key}" isn't an editable design token.` };
    const value = varsPatch[key];

    if (value == null || value === "") {
      delete nextTheme[key];
      continue;
    }
    if (typeof value !== "string") {
      return { error: `"${key}" must be a string.` };
    }
    if (def.type === "color") {
      if (!HEX_COLOR_RE.test(value.trim())) {
        return { error: `"${key}" must be a hex color like #1f3552.` };
      }
      nextTheme[key] = value.trim();
    } else if (def.type === "font") {
      if (!ALLOWED_FONT_VALUES.has(value)) {
        return { error: `"${key}" must be one of the provided font choices.` };
      }
      nextTheme[key] = value;
    } else if (def.type === "range") {
      const numeric = parseFloat(String(value).replace(def.unit || "", "").trim());
      if (!Number.isFinite(numeric) || numeric < def.min || numeric > def.max) {
        return { error: `"${key}" must be a number between ${def.min} and ${def.max}.` };
      }
      nextTheme[key] = `${numeric}${def.unit || ""}`;
    }
  }

  settings.theme = nextTheme;
  saveDesignSettings(settings);
  return { settings };
}

function updateContent(id, text) {
  const def = ALLOWED_EDITABLE[id];
  if (!def) return { error: `"${id}" isn't an editable field.` };
  if (typeof text !== "string") return { error: "Expected a string." };

  const trimmed = text.trim();
  const settings = getDesignSettings();
  const nextContent = Object.assign({}, settings.content);

  if (!trimmed) {
    delete nextContent[id];
  } else {
    if (trimmed.length > def.maxLen) {
      return { error: `"${id}" can't be longer than ${def.maxLen} characters.` };
    }
    nextContent[id] = trimmed;
  }

  settings.content = nextContent;
  saveDesignSettings(settings);
  return { settings };
}

function updateOrder(group, order) {
  const def = ALLOWED_REORDER_GROUPS[group];
  if (!def) return { error: `"${group}" isn't a reorderable group.` };
  if (!Array.isArray(order)) return { error: "Expected { order: [ids...] }." };

  const allowedIds = def.items.map((i) => i.id);
  const isSamePermutation =
    order.length === allowedIds.length &&
    allowedIds.every((id) => order.includes(id)) &&
    new Set(order).size === order.length;

  if (!isSamePermutation) {
    return { error: `Order must contain exactly these ids, each once: ${allowedIds.join(", ")}.` };
  }

  const settings = getDesignSettings();
  settings.order = Object.assign({}, settings.order, { [group]: order });
  saveDesignSettings(settings);
  return { settings };
}

function updateVisibility(id, visible) {
  if (!HIDEABLE_SECTION_IDS.includes(id)) return { error: `"${id}" isn't a hideable section.` };
  if (typeof visible !== "boolean") return { error: "Expected a boolean." };

  const settings = getDesignSettings();
  const hiddenSet = new Set(settings.hidden || []);
  if (visible) hiddenSet.delete(id);
  else hiddenSet.add(id);
  settings.hidden = Array.from(hiddenSet);
  saveDesignSettings(settings);
  return { settings };
}

function resetDesign(scope) {
  const settings = getDesignSettings();
  if (scope === "theme" || scope === "all") settings.theme = {};
  if (scope === "content" || scope === "all") settings.content = {};
  if (scope === "order" || scope === "all") settings.order = {};
  if (scope === "hidden" || scope === "all") settings.hidden = [];
  saveDesignSettings(settings);
  return settings;
}

// One-time move (14 Dec 2026): the Instagram feed now sits at the bottom of
// the page, just above the final signup, so visitors meet the chatbot first.
// (It briefly sat directly below the hero; that earlier one-time move ran
// under the flag "migration_instagram_below_hero_v1".) A section order saved
// earlier in Design Mode would otherwise keep it where it was, so on first
// boot after this change move "instagram" to the end of any saved order,
// once. A flag in app_settings makes this safe to re-run on every start, and
// later drags in Design Mode are left alone. Only the design-settings row is
// touched; no user data.
const IG_BOTTOM_MIGRATION_KEY = "migration_instagram_bottom_v1";
function migrateInstagramToBottom() {
  try {
    const done = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(IG_BOTTOM_MIGRATION_KEY);
    if (done) return;
    const row = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(LANDING_DESIGN_SETTINGS_KEY);
    if (row && row.value) {
      const parsed = JSON.parse(row.value);
      const list = parsed && parsed.order && parsed.order["landing-sections"];
      if (Array.isArray(list)) {
        parsed.order["landing-sections"] = list.filter((id) => id !== "instagram").concat(["instagram"]);
        saveDesignSettings(parsed);
      }
    }
    db.prepare(
      "INSERT INTO app_settings (key, value, updated_at) VALUES (?, '1', datetime('now')) " +
        "ON CONFLICT(key) DO NOTHING"
    ).run(IG_BOTTOM_MIGRATION_KEY);
  } catch (err) {
    console.warn("[landing-design] instagram order migration skipped:", err.message);
  }
}

// One-time move (14 Dec 2026): shahrokh wants the top of the page to be
// about using the chatbot: the "Ask about your child" chat box (with the
// "Keep the conversation going" button) right after the hero, then the
// question library, then the sample questions
// and "Why parents use it", and only information after that. Put those
// four first in any section order saved earlier in Design Mode, once
// (flag below), keeping the rest in their saved order. Later drags in
// Design Mode are left alone. Only the design-settings row is touched.
// (v1 of this move, with the library first, already ran on the live
// database; v2 puts the chat box first.)
const CHAT_FIRST_MIGRATION_KEY = "migration_chatbot_first_v2";
const CHAT_FIRST_IDS = ["try-it", "library", "sample-questions", "why-parents"];
function migrateChatbotFirst() {
  try {
    const done = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(CHAT_FIRST_MIGRATION_KEY);
    if (done) return;
    const row = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(LANDING_DESIGN_SETTINGS_KEY);
    if (row && row.value) {
      const parsed = JSON.parse(row.value);
      const list = parsed && parsed.order && parsed.order["landing-sections"];
      if (Array.isArray(list)) {
        parsed.order["landing-sections"] = CHAT_FIRST_IDS.concat(list.filter((id) => !CHAT_FIRST_IDS.includes(id)));
        saveDesignSettings(parsed);
      }
    }
    db.prepare(
      "INSERT INTO app_settings (key, value, updated_at) VALUES (?, '1', datetime('now')) " +
        "ON CONFLICT(key) DO NOTHING"
    ).run(CHAT_FIRST_MIGRATION_KEY);
  } catch (err) {
    console.warn("[landing-design] chatbot-first order migration skipped:", err.message);
  }
}

// One-time move (15 Dec 2026, homepage clarity update): Shahrokh wants the
// top of the page to read: chat box, "Keep the conversation going", the 356
// questions, "Understand your child", then the short trust section, then
// the sample questions and "Why parents use it". New sections aren't in any
// order saved earlier, so without this they'd stay above every saved
// section. Same pattern and safety as the migrations above: once (flag),
// keeps the rest in saved order, only the design-settings row is touched.
const CLARITY_MIGRATION_KEY = "migration_homepage_clarity_v1";
const CLARITY_FIRST_IDS = ["try-it", "keep-going", "library", "understand", "trust", "sample-questions", "why-parents"];
function migrateHomepageClarity() {
  try {
    const done = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(CLARITY_MIGRATION_KEY);
    if (done) return;
    const row = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(LANDING_DESIGN_SETTINGS_KEY);
    if (row && row.value) {
      const parsed = JSON.parse(row.value);
      const list = parsed && parsed.order && parsed.order["landing-sections"];
      if (Array.isArray(list)) {
        parsed.order["landing-sections"] = CLARITY_FIRST_IDS.concat(list.filter((id) => !CLARITY_FIRST_IDS.includes(id)));
        saveDesignSettings(parsed);
      }
    }
    db.prepare(
      "INSERT INTO app_settings (key, value, updated_at) VALUES (?, '1', datetime('now')) " +
        "ON CONFLICT(key) DO NOTHING"
    ).run(CLARITY_MIGRATION_KEY);
  } catch (err) {
    console.warn("[landing-design] homepage clarity order migration skipped:", err.message);
  }
}

// One-time shortening (16 Dec 2026): Shahrokh asked to cut the homepage's
// repeats. These sections overlap others (why-parents ~ understand;
// chat-demo repeats the beta signup; why-not-search and sources repeat the
// research/trust sections), so they're HIDDEN, not deleted: an admin can
// show any of them again in Design Mode. Once (flag); only the design
// settings row is touched; creates the row if none exists yet.
const SHORTEN_MIGRATION_KEY = "migration_homepage_shorten_v1";
const SHORTEN_HIDE_IDS = ["why-parents", "chat-demo", "why-not-search", "sources"];
function migrateHomepageShorten() {
  try {
    const done = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(SHORTEN_MIGRATION_KEY);
    if (done) return;
    const settings = getDesignSettings();
    const hidden = new Set(settings.hidden || []);
    SHORTEN_HIDE_IDS.forEach((id) => { if (HIDEABLE_SECTION_IDS.includes(id)) hidden.add(id); });
    settings.hidden = Array.from(hidden);
    saveDesignSettings(settings);
    db.prepare(
      "INSERT INTO app_settings (key, value, updated_at) VALUES (?, '1', datetime('now')) " +
        "ON CONFLICT(key) DO NOTHING"
    ).run(SHORTEN_MIGRATION_KEY);
  } catch (err) {
    console.warn("[landing-design] homepage shorten migration skipped:", err.message);
  }
}

// One-time (17 Dec 2026, before Shahrokh's presentation): "Understand your
// child" and the new bedtime-story section go to the top, right under the
// hero, and the chess section is hidden (later removed from the page
// entirely, 17 Dec 2026, at Shahrokh's request; /chess/ still works; an admin could show it
// again in Design Mode). Same pattern and safety as the migrations above.
const POLISH_MIGRATION_KEY = "migration_presentation_polish_v1";
function migratePresentationPolish() {
  try {
    const done = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(POLISH_MIGRATION_KEY);
    if (done) return;
    const settings = getDesignSettings();
    const list = settings.order && settings.order["landing-sections"];
    if (Array.isArray(list) && list.length) {
      const first = ["understand", "help-story"];
      settings.order["landing-sections"] = first.concat(list.filter((id) => !first.includes(id)));
    }
    const hidden = new Set(settings.hidden || []);
    hidden.add("chess");
    settings.hidden = Array.from(hidden);
    saveDesignSettings(settings);
    db.prepare(
      "INSERT INTO app_settings (key, value, updated_at) VALUES (?, '1', datetime('now')) " +
        "ON CONFLICT(key) DO NOTHING"
    ).run(POLISH_MIGRATION_KEY);
  } catch (err) {
    console.warn("[landing-design] presentation polish migration skipped:", err.message);
  }
}

// One-time (17 Dec 2026): Shahrokh asked to take the Instagram section off
// for now (his feed is mostly animations, not parenting posts yet). Hidden,
// not deleted: an admin can show it again in Design Mode once there are
// parenting videos there.
const HIDE_INSTAGRAM_KEY = "migration_hide_instagram_v1";
function migrateHideInstagram() {
  try {
    if (db.prepare("SELECT value FROM app_settings WHERE key = ?").get(HIDE_INSTAGRAM_KEY)) return;
    const settings = getDesignSettings();
    const hidden = new Set(settings.hidden || []);
    hidden.add("instagram");
    settings.hidden = Array.from(hidden);
    saveDesignSettings(settings);
    db.prepare(
      "INSERT INTO app_settings (key, value, updated_at) VALUES (?, '1', datetime('now')) ON CONFLICT(key) DO NOTHING"
    ).run(HIDE_INSTAGRAM_KEY);
  } catch (err) {
    console.warn("[landing-design] hide instagram migration skipped:", err.message);
  }
}

// One-time (17 Dec 2026): put the new "Is this normal?" section right after
// "Understand your child" in any saved order.
const STAGES_MIGRATION_KEY = "migration_stages_section_v1";
function migrateStagesSection() {
  try {
    if (db.prepare("SELECT value FROM app_settings WHERE key = ?").get(STAGES_MIGRATION_KEY)) return;
    const settings = getDesignSettings();
    const list = settings.order && settings.order["landing-sections"];
    if (Array.isArray(list) && list.length) {
      const rest = list.filter((id) => id !== "stages");
      const at = rest.indexOf("understand");
      rest.splice(at === -1 ? 0 : at + 1, 0, "stages");
      settings.order["landing-sections"] = rest;
      saveDesignSettings(settings);
    }
    db.prepare(
      "INSERT INTO app_settings (key, value, updated_at) VALUES (?, '1', datetime('now')) ON CONFLICT(key) DO NOTHING"
    ).run(STAGES_MIGRATION_KEY);
  } catch (err) {
    console.warn("[landing-design] stages migration skipped:", err.message);
  }
}

module.exports = {
  migrateStagesSection,
  migrateHideInstagram,
  migratePresentationPolish,
  migrateHomepageShorten,
  migrateInstagramToBottom,
  migrateChatbotFirst,
  migrateHomepageClarity,
  getDesignPayload,
  getDesignSettings,
  updateTheme,
  updateContent,
  updateOrder,
  updateVisibility,
  resetDesign,
  ALLOWED_THEME_VARS,
  ALLOWED_EDITABLE,
  ALLOWED_REORDER_GROUPS,
  HIDEABLE_SECTION_IDS
};
