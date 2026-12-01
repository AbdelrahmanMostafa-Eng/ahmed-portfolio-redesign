<div align="center">

![AHMED ELKHATEEB branded repository banner](docs/brand-banner.svg)

# AHMED ELKHATEEB

**Software Engineering · IT · AI Education**

![Repository](https://img.shields.io/badge/Repository-Private-243d50?style=flat-square) ![Docs](https://img.shields.io/badge/Documentation-Updated-158caa?style=flat-square) ![Source](https://img.shields.io/badge/Source-GitHub-3b5366?style=flat-square)

[**Repository overview ↗**](https://github.com/a7mdel5taeeb-eng/ahmedelkhateeb-tech) · [**Architecture ↓**](#-architecture-at-a-glance) · [**Project notes ↓**](#-original-project-documentation)

</div>

---

## ✨ Overview · نبذة عن المشروع

**Private portfolio project**

The package.json identifies this project as ahmed-elkhateeb-portfolio. The older README's EinCode and Code Forge references appear to be leftover template text, so they should not be used as the project name.

| | Focus area |
|:--:|:--|
| 🧭 | Professional identity |
| 🧩 | Reusable components |
| 🌐 | Next.js pages |
| ⚙️ | Personal portfolio |

**Core stack:** Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Motion

## 🪪 Contact card · بطاقة التواصل

```text
┌──────────────────────────────────────────────────────────────────────┐
│  ahmed@portfolio:~$ whoami                                            │
│  Ahmed Elkhateeb                                                       │
│  Computer & Software Engineer · Saudi Arabia                          │
├──────────────────────────────────────────────────────────────────────┤
│  portfolio  https://ahmedelkhateeb-tech.vercel.app/                   │
│  email      a7mdel5taeeb@gmail.com                                    │
│  phone      +966 56 422 7074                                          │
│  whatsapp   https://wa.me/966564227074                                │
│  github     https://github.com/a7mdel5taeeb-eng                       │
├──────────────────────────────────────────────────────────────────────┤
│  focus      Software · Web · AI Education · IT Systems                │
│  status     Open to new conversations                                 │
└──────────────────────────────────────────────────────────────────────┘
```

> Native Markdown “business card” — intentionally text-only, so it stays crisp,
> copyable, accessible, and readable in every GitHub theme.

## 🎨 Design system & content

The site uses a calm editorial design: warm paper background, IBM Plex / Inter Tight type (IBM Plex Sans Arabic for Arabic), hairline cards, word-by-word title reveals, dot-matrix section animations, sticky stacking cards, a magnetic cursor and a once-per-visit intro. Light by default, with a dark theme and full English/Arabic (RTL) support.

| What | Where |
|:--|:--|
| All copy, in English and Arabic | `lib/content.ts` |
| Colours, type and animation tokens | `app/globals.css` |
| Home sections | `components/site/sections.tsx` |
| Inner pages (Disciplines, Experience, Profile, Contact) | `components/site/pages.tsx` |

**Photos** live in `public/images/` and are picked up automatically by base name (`.webp`, `.jpg`, `.png` or `.avif`):

| File name | Used in |
|:--|:--|
| `ahmed-portrait` | Hero arch portrait, Profile page plate, Contact page |
| `ahmed-matrix` | "The choice" cinematic section on the home page |
| `ict` (optional) | Current-role card — a drawn animation shows until it is added |

The share image (Open Graph) is generated at build time by `app/opengraph-image.tsx` from `assets/og-portrait.jpg`.

## 🧠 Architecture at a glance

```mermaid
flowchart LR
    P0["Visitors"]
    P1["Next.js App Router"]
    P2["Portfolio interface"]
    P0 --> P1
    P1 --> P2
    style P0 fill:#153f57,color:#fff,stroke:#4bcce9,stroke-width:2px
```

*Conceptual project map — not a claim of production deployment or complete infrastructure.*

## 📂 Repository map

`app/` · `components/` · `public/` · `styles/` · `package.json`

## 🛡️ Working principles

- Preserve existing working functionality and keep application changes separate from documentation updates.
- Run the relevant project checks before merging application changes.
- Do not commit credentials, private customer/school data, or local environment files.
- Validate bilingual layouts, accessibility and mobile behavior where applicable.

---

## 📚 Original project documentation

The established README content below is intentionally preserved, including the project's setup instructions, detailed notes, and historical checkpoints.

---

# EinCode

A modern, minimal code editor / playground built with Next.js, React and Radix UI.

Version: `0.1.1`

## What the project does

Code Forge is a lightweight, opinionated editor UI and playground intended for experimenting with editor-like components and small developer tools. It demonstrates a modern stack including Next.js 16, React 19, TypeScript, Tailwind CSS and Radix UI primitives.

### Why this is useful

- Fast developer playground to prototype editor UX and integrations.
- Collection of reusable UI components (see `components/`).
- Up-to-date with Next.js 16 and React 19 modern patterns (app router, server components).

#### Key features

- App shell and layout in `app/`
- Reusable UI primitives under `components/` (cursor glow, header, footer, workbench, etc.)
- Styling with Tailwind CSS and global styles in `styles/` and `app/globals.css`
- TypeScript-first codebase

##### Getting started

Prerequisites

- Node.js 18 or newer
- pnpm (recommended) — install from <https://pnpm.io/>

Quick start

\`\`\`bash
# install dependencies
pnpm install

# run development server
pnpm dev
\`\`\`

Available scripts

- `pnpm dev` — runs `next dev` (development server)
- `pnpm build` — runs `next build` (production build)
- `pnpm start` — runs `next start` (serve built app)
- `pnpm lint` — run `eslint .`

Building for production

\`\`\`bash
pnpm build
pnpm start
\`\`\`

Project layout (high level)

- `app/` — Next.js App Router pages and layout
- `components/` — UI components and small feature pieces
- `lib/` — utilities and helpers
- `public/` — static assets
- `styles/` — global styles and Tailwind CSS entry

Where to get help

- Create an issue: <https://github.com/ehsanghaffar/code-forge/issues>
- For quick questions, open a discussion or file a concise issue with reproduction steps.

Who maintains this project

- Maintainer: Ehsan Ghaffar — listed as the package author.

Contributing

Contributions are welcome. Open an issue to discuss larger changes, or send a pull request with a focused, well-documented change. Keep changes small and include a description and screenshots (if UI-related).

Notes and next steps

- Consider adding a `CONTRIBUTING.md` and CI badges for build/lint status.
- If you want, I can add a basic `CONTRIBUTING.md` and a PR template next.

---

If anything in this README should be adjusted (more examples, extra badges, or internal docs links), tell me which parts you want expanded and I'll update it.
