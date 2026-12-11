# Engineering Interview Academy

An interactive learning platform that prepares an experienced backend engineer for SDE-2 interviews in **three tracks**:

- ☁️ **Azure Cloud Engineering** — hierarchy, compute, networking, storage, identity, messaging, monitoring, deployment, reliability
- 🗃️ **Data Engineering** — modelling, pipelines, Spark internals, Kafka streaming, file formats, warehousing, Airflow, data quality, system design
- 💜 **.NET Core Backend** — C#, runtime/GC, async, ASP.NET Core, middleware & DI, EF Core, security, production engineering, architecture

## Philosophy

Every lesson follows **LEARN → VISUALISE → INTERACT → PRACTISE → RECALL → INTERVIEW**:

1. A plain-language explanation with an analogy
2. *Why it exists* — the engineering problem it solves
3. Internals shown as step-through / interactive diagrams
4. Hands-on decision games (no fake "real cloud" pretence — clearly educational simulations)
5. Real-world production usage with AWS/Java comparisons where instructive
6. 6 interview questions per lesson (3 conceptual, 2 scenario, 1 difficult follow-up)
7. Quick revision: 5 takeaways, terminology, one mental model, a 30-second interview answer

Topics carry an explicit priority: ⭐ MUST KNOW / good to know — this is an 80/20 interview crash course, not an encyclopaedia.

## Features

- **Interactive diagrams** driven by data: step-through flows (ARM request, Kafka offsets, middleware pipeline), explorable hierarchies, scenario decision games
- **Quiz engine** — MC, multi-select, order-arrangement, code-output reasoning and short-answer questions; nothing is revealed before submission; every answer records into progress
- **Interview Arena** — one-question-at-a-time mock interviews with a transparent self-scored rubric (correctness / completeness / depth / clarity) and a personalized weak-topic report
- **Spaced repetition** — same day → 1 → 3 → 7 → 14 day review intervals driven by lesson completion and quiz performance
- **Dashboard** — track progress, quiz accuracy, streak, weakest topics, and "Continue learning" resume
- **Dark & light themes**, responsive layout, no login needed — all state persists in `localStorage` (versioned, with safe fallbacks)

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production build
npm run preview  # serve the production build
```

## Architecture

```
src/
  types.ts                  # content model: lessons as structured block data
  lib/
    router.tsx              # tiny hash router
    storage.ts              # versioned localStorage progress store + hooks
    components.tsx          # diagram/playground registries
  components/
    layout/                 # app shell, sidebar, theme
    diagrams/               # SteppedFlow, ClickTree, PickerSim (data-driven)
    lesson/Blocks.tsx       # renders lesson block types
    quizzes/QuizEngine.tsx  # the quiz runner
  data/
    azure/  data/  dotnet/  # curricula (pure datafiles)
    quiz/                   # quiz banks per track
  pages/                     # Dashboard, Track, Lesson, Practice, Interview, Revision, Bookmarks
```

Lessons, diagrams and quizzes are **data, not components** — new content is added by writing typed data files; diagrams are configured by props, so lesson authors rarely touch React.

## Honest limits

- Diagrams and pickers are educational simulations, not real cloud execution.
- Interview-mode rubric scores are self-assessed; short answers are graded by key-point matching — treat both as a guide, not an expert interviewer.
