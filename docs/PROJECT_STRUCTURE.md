# Project structure

```
Aaj-Kya-Banega/
├── app/              The app: screens + suggestion engine (React, TypeScript, Vite)
├── data/             Sample data for testing (real family goes in data/private/, never in Git)
├── supabase/         Database tables and security rules (schema.sql)
├── docs/             Plans and documentation (roadmap, this file)
├── .github/          GitHub settings: workflows/deploy.yml puts the app online on every push
├── .gitignore        Files Git should never save (secrets, downloads, build output)
├── .gitattributes    Keeps line endings consistent across Windows / Mac / Linux
└── README.md         What the app is — the first thing people see on GitHub
```

## Why split it like this?

- **app/** changes the most, so keeping it separate makes its history easy to follow.
- **data/** lets us design and test the information first, before any screens exist.
- **docs/** keeps decisions written down, so future-you remembers why things are the way they are.

Git doesn't track empty folders, so each folder has a small README.md to keep it in the repo
and explain what goes there.
