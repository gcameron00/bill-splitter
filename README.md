# 🧾 Split the Bill

A small, elegant web app that helps a group of friends split a restaurant bill
when **one or two people pay** and everyone else owes their share. Enter the
total, work out the tip, record who paid what, and the app tells you the
smallest set of repayments that settles everyone up.

Built for a European audience — tip suggestions of 5 / 10 / 15 %, multiple
currency symbols, and the assumption that tipping is optional.

> **Private by design.** Everything runs in the browser. There's no account, no
> server and no tracking — the numbers you type never leave your device.

## ✨ Features

- **Step-by-step wizard** — people → total → tip → who paid → result.
- **Tip helper** — one-tap 5 / 10 / 15 % suggestions, plus a free-form "actual
  tip" field for whatever you really left.
- **Smart settlement** — computes each person's fair share and the minimal set
  of "A pays B" transfers to settle up.
- **Groups, not just people** — a "person" can be a couple or family paying as
  one.
- **Live running total** — see how much has been paid versus what's due as you
  type.
- **Currencies** — €, £, $, CHF, kr.
- **Responsive & themed** — works on phones and laptops, with automatic light /
  dark mode.
- **Accessible** — keyboard friendly, focus management, skip link, reduced-motion
  support.
- **Zero dependencies** — plain HTML, CSS and vanilla JS. No build step.

## 🚀 Getting started

It's a fully static site, so any static file server works. From the project
root:

```bash
# Python 3
python3 -m http.server 8080

# …or Node
npx serve .
```

Then open <http://localhost:8080>.

> Tip: load the site from a server (not a `file://` path) so the absolute asset
> paths like `/assets/css/styles.css` resolve correctly.

## 📁 Project structure

```
.
├── index.html              # The bill-splitter wizard (the app)
├── about/
│   └── index.html          # About page — how the maths & privacy work
├── assets/
│   ├── css/styles.css      # All styling (design tokens, layout, components)
│   ├── js/main.js          # Wizard state, validation & settlement algorithm
│   └── favicon.svg         # Themed favicon
├── docs/
│   └── IMPLEMENTATION_PLAN.md  # Build plan & roadmap
├── README.md
└── .gitignore
```

## 🧮 How the split works

1. **Grand total** = bill + tip.
2. **Fair share** = grand total ÷ number of people/groups.
3. **Balance** for each person = what they paid − their fair share.
   - Positive → they are **owed** money.
   - Negative → they **owe** money.
4. **Settlement** greedily matches the biggest debtor to the biggest creditor,
   one transfer at a time, until everyone is square. This keeps the number of
   payments minimal.

See the [About page](about/index.html) for a worked example.

## ☁️ Deployment (Cloudflare Pages)

This site is designed for [Cloudflare Pages](https://pages.cloudflare.com/):

1. Push this repository to GitHub.
2. In the Cloudflare dashboard: **Workers & Pages → Create → Pages → Connect to
   Git** and select the repo.
3. Build settings:
   - **Framework preset:** None
   - **Build command:** *(leave empty)*
   - **Build output directory:** `/` (the repository root)
4. Deploy. Every push to the production branch publishes automatically.

No build step is required because the site is already plain static files.

## 🛠️ Tech

- HTML5, CSS3 (custom properties, `prefers-color-scheme`, `color-mix`)
- Vanilla JavaScript (no framework, no bundler)

## 📄 License

Add a license of your choice (e.g. MIT) before publishing.
