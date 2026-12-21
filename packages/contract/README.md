# Cross-Platform Parity Contract

`test-vectors.json` is the language-agnostic source of truth for BP Tracker's domain calculations.

Both runtimes execute the exact same vectors:

- **TypeScript (Vitest):** `packages/analytics/src/__tests__/contract.test.ts`
- **Kotlin (JUnit, Phase 2):** `apps/android/app/src/test/.../ContractParityTest.kt`

When adding or changing a classification threshold, statistic, or validation bound, update `test-vectors.json` first and verify both test suites pass.
