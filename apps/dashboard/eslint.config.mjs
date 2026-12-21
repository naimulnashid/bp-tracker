// Flat ESLint config for the Next.js dashboard.
//
// Next 16 dropped the compiled babel eslint-parser that the legacy
// `eslint-config-next` still requires, so we compose the modern flat config
// directly: typescript-eslint for parsing/rules, the Next plugin for
// framework rules, react-hooks for hook safety, and prettier to disable
// formatting rules (Prettier owns formatting).
import js from '@eslint/js';
import nextPlugin from '@next/eslint-plugin-next';
import eslintConfigPrettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['.next/**', 'next-env.d.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: { '@next/next': nextPlugin, 'react-hooks': reactHooks },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
      ...reactHooks.configs.recommended.rules,
      // TypeScript already checks for undefined identifiers (incl. browser globals).
      'no-undef': 'off',
    },
  },
  eslintConfigPrettier,
);
