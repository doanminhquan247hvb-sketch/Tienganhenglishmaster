# Implementation Plan: English Master K1750 (Beta) • Version 3.6

## User Review & Critical Decisions

> [!IMPORTANT]
> Please review the design and functional scope below based on your confirmed preferences before code implementation begins:
>
> - **Release Target**: Site code **K1750 (Beta)**, Version **3.6** (preserving **K1725 (Chính thức • 3.5)** in update history for safe comparison/rollback).
> - **Top-Bar Basic / Aero & Text Color Controls**: Compact toggles for **Basic** (crisp high-contrast opaque cards) vs. **Aero** (frosted translucent glass panels) plus a **Readable Text Color** swatch selector directly in the top navigation bar, synced with the Theme Customizer modal.
> - **App-Wide Grade 8, 9, 11 & 12 Curriculum**: Full addition of **Grade 9 (12 Units)** alongside completed vocabulary banks across every unit of **Grades 8 (12 Units), 11 (10 Units), and 12 (10 Units)** everywhere in the application (dashboard, units, vocabulary, grammar, exam generator, Word export, question bank, mini-games, and Chatbot).
> - **Vietnamese → English Translator & Word Example Inspector**: Dedicated navigation tab (**Dịch & Ví dụ**) combined with direct `"Xem ví dụ"` and `"Dịch Việt → Anh"` quick actions inside the Vocabulary flashcards view.
> - **Chatbot Feature Introductions & Quick-Launch Cards**: Chatbot is authorized to proactively introduce app capabilities and render clickable shortcut buttons inside chat replies to open modules directly.

---

## 1. Overview & Core Concept

**K1750 (Beta) • Phiên bản 3.6** elevates English Master into a four-grade (8, 9, 11, 12) Global Success learning workspace built around maximum text legibility, customizable visual comfort, practical bilingual comprehension, and guided navigation:

1. **Unmistakable Text Legibility & Dual Visual Modes (Basic / Aero)**: Students studying over custom wallpapers or themed surfaces can pick crisp readable ink tones (charcoal, pure black, deep navy, emerald ink, burgundy, pure white, amber gold, or custom hex) and toggle between **Basic** (solid zero-distraction surfaces) and **Aero** (frosted glass translucency with luminous top edges) straight from the top header.
2. **Complete Four-Grade Global Success Library**: Bridges middle school to high school seamlessly by introducing **Grade 9 (12 Units)** end-to-end and filling out missing unit vocabularies for **Grade 8 (all 12 Units)**, **Grade 11 (Units 5–10 added at full depth alongside Units 1–4)**, and **Grade 12 (all 10 Units)**.
3. **Instant Vietnamese → English Translation & Word Example Explorer**: Answers *"What does this word look like in real sentences?"* and *"How do I express this Vietnamese idea in English?"* with pronunciation audio, IPA phonetics, part-of-speech tags, highlighted example sentences, collocations, and grammar notes.
4. **Proactive Chatbot Tour Guide**: Chatbot welcomes students, explains new tools, remembers struggle points, and embeds one-tap launch buttons inside its messages so learners jump straight into practicing rather than hunting through menus.

---

## 2. User Experience & Visual Design

Following our educational workspace and visual craft standards:

- **Typography & Contrast Hierarchy**: Retain `Plus Jakarta Sans` / `Lexend` display and body typography (`14px+` comfortable body legibility, monospace phonetics/formulas), ensuring WCAG AA contrast (`>= 4.5:1`) regardless of active wallpaper or Aero transparency via smart ink tokens and subtle contrast backing when needed.
- **Zero-Pill Header & Surface Discipline**: Keep header selectors crisp, structured, and bounded. Group the new **Basic / Aero** segmented switch and **Text Color** quick palette cleanly inside the top utility bar so controls remain one click away without overflowing mobile layouts.
- **Basic vs. Aero Visual Tokens**:
  - **Basic Mode**: Clean off-white (`#F8FAFC`) canvas, solid white (`#FFFFFF`) cards with crisp `1px` borders (`#E2E8F0`), clear typographic ink (`#0F172A`), zero backdrop blur washout — engineered for long reading sessions and test focus.
  - **Aero Mode**: Frosted glass card surfaces (`backdrop-filter: blur(18px)`), luminous specular top borders (`rgba(255, 255, 255, 0.7)`), subtle soft elevation shadows, and adaptive translucent tinted layers over the user's chosen wallpaper.
- **Text Color Control ("Cho chữ màu để nhìn thấy được chữ")**:
  - Instant header quick selector with clear high-contrast ink swatches (Auto Contrast, Deep Slate, Pure Black, Midnight Indigo, Forest Ink, High-Contrast White for dark themes, Warm Amber, plus Custom Color picker) and an optional protective soft backing toggle for overlays on photos.
- **Translator & Example Inspector UX**:
  - Balanced two-zone workspace: **Input & Language Direction Panel** (Vietnamese → English primary mode with swap toggle, quick sample phrases, pronunciation speaker, and clear submit state) paired with **Example & Meaning Breakdown Deck** displaying IPA, word class, nuanced Vietnamese/English meanings, **3–4 real contextual sentences** with the target term visually highlighted, collocations, and exam tips.
  - Inside **Vocabulary & Flashcards**, every flashcard features an action button (`Xem ví dụ`) that reveals or opens rich multi-sentence examples immediately without leaving the unit filter.

---

## 3. Key Product Decisions & Trade-Offs

| Decision Area | Selected Approach | Trade-Off & Rationale |
| :--- | :--- | :--- |
| **Translation & Example Generation** | Hybrid: Instant local dictionary match across Grades 8/9/11/12 curriculum + Server-side Gemini (`gemini-4-hydrogen`) for arbitrary phrases/sentences | Curriculum vocabulary responds in zero milliseconds even offline, while any custom Vietnamese phrase or unfamiliar word receives natural, grammatically accurate English translations and contextual examples from the backend AI without exposing API keys. |
| **Basic / Aero Styling Propagation** | CSS Custom Properties & root data attributes managed centrally alongside React theme state | Allows Basic/Aero switches and Text Color presets to apply instantaneously across header bars, cards, modals, and text blocks without rewriting every nested component manually. |
| **Grade 9 Expansion Scope** | Full 12 Units, 12 Grammar Modules, 120+ Flashcards, Preset Exams, and Question Bank across all tabs | Matches the 12-unit Global Success Grade 9 textbook structure consistently so every Grade switcher (`8 • 9 • 11 • 12`) works identically with zero empty states across Word Export, Mini-games, Units Matrix, and Exam Generator. |
| **Chatbot Quick-Launch Navigation** | Structured action metadata attached to Chatbot assistant replies | Rather than relying on plain text instructions, clickable action chips directly invoke tab switching (and optional grade selection), honoring Chatbot's feature-introduction permission cleanly. |

---

## 4. Technical Architecture & Data Strategy

```
+-----------------------------------------------------------------------------+
|                        TOP HEADER & GLOBAL THEME ENGINE                     |
|  [Site: K1750 (Beta) • 3.6]  [Grade: 8 | 9 | 11 | 12]  [Basic / Aero] [Ink] |
+--------------------------------------+--------------------------------------+
                                       | (Theme CSS Vars + Active Grade State)
         +-----------------------------+-----------------------------+
         v                             v                             v
+--------------------+     +-----------------------+     +--------------------+
| 4-GRADE CURRICULUM |     | TRANSLATE & EXAMPLES  |     |   PROACTIVE CHAT   |
|  Grades 8, 9, 11,  |     | Dedicated Nav Tab +   |     | Feature Intro +    |
|  12 Units, Grammar,| <-> | Vocab Card Integration| <-> | Quick-Launch Tabs  |
|  Full Vocab & Bank |     | Vi -> En & "Xem ví dụ"|     | + Exam File Import |
+--------------------+     +-----------+-----------+     +---------+----------+
                                       |                             |
                                       v                             v
+-----------------------------------------------------------------------------+
|                        BACKEND API LAYER (Express + Gemini)                 |
|  • POST /api/translate-example : Structured JSON Vi->En & multi-examples    |
|  • POST /api/tutor-chat        : Empathic coaching + Feature quick actions  |
|  • POST /api/extract-exam-questions : Continuous exam file -> Question Bank |
+-----------------------------------------------------------------------------+
```

### Core Data & Module Strategy

1. **Theme & Readability Engine**:
   - Extend the persisted theme configuration with `uiStyle` (`'basic' | 'aero'`), `textColorMode`, `customTextColor`, and `readableContrastBoost`.
   - Apply CSS variables and adaptive surface utility classes at the document root so text colors remain sharp and legible across dashboards, flashcards, tables, and overlays.
   - Surface compact toggles inside the Header utility strip alongside the full Theme Customizer dialog.
2. **Release Registry (`K1750 (Beta)` • Version `3.6`)**:
   - Promote `K1750` (`channel: 'beta'`, `versionTag: '3.6'`) as the active latest release metadata while retaining `K1725 (Chính thức • 3.5)` cleanly in version history and pending-update logic.
   - Update HTML `<title>`, metadata descriptions, and startup labels consistently.
3. **Complete Four-Grade Curriculum & Vocabulary Expansion**:
   - Standardize grade typing to `8 | 9 | 11 | 12` across all selectors and data getters.
   - Add a dedicated **Grade 9 Global Success** dataset covering all **12 textbook units** (Local Community → Career Choices), 120+ rich vocabulary flashcards, 12 structured grammar lessons with exam traps, and an extensive Grade 9 MCQ question bank + preset exams.
   - Complete **Grade 8** flashcards across all 12 units, **Grade 11** flashcards across Units 5–10 (matching Units 1–4 thoroughness), and **Grade 12** flashcards across all 10 units so every unit in all four grades has substantial interactive flashcards and quiz pools.
4. **Vietnamese → English Translator & Word Example Inspector**:
   - Create a dedicated view component (`Dịch & Ví dụ`) plus an inline `"Xem ví dụ"` drawer/modal usable directly from Vocabulary flashcards.
   - Add a server endpoint (`POST /api/translate-example`) powered by `@google/genai` (`gemini-4-hydrogen`) using structured JSON output (`Type.OBJECT`) returning Vietnamese-to-English translation, IPA, part of speech, nuanced definitions, 3+ bilingual contextual example sentences, collocations, and synonyms, with instant client-side curriculum matching for offline resilience and explicit error banners on network/API issues.
5. **Chatbot Feature Introductions & One-Tap Actions**:
   - Update the Chatbot system instructions and server response format (`POST /api/tutor-chat`) so Chatbot naturally introduces app capabilities (Grades 8/9/11/12, Basic/Aero theme & text color helper, Translator & Examples, Question Bank upload, Word Export) when welcoming learners or answering `"What can this app do?"`.
   - Attach validated quick-launch action buttons inside chat bubbles (`tabId`, `label`, optional `grade`) wired directly to navigation state.
