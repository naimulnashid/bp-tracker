# Contributing

Thank you for your interest in contributing to BP Tracker!

## Guidelines

1. Keep commits focused (one logical change per commit) using conventional commit messages (`feat:`, `fix:`, `docs:`, `chore:`).
2. Update `CHANGELOG.md` alongside notable user-facing changes.
3. Never commit `.env*`, `local.properties`, keystores, real medical data, or screenshots of real usage.

## Quality Checks

Run from the repository root before pushing:

```bash
npm run lint
npm run typecheck
npm run format:check
npm test
```
