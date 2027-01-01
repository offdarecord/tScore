// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import i18next from 'eslint-plugin-i18next';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * A `catch` that throws the reason away says why in a comment inside it (#604): otherwise the log
 * can't explain a venue problem (ADR 0012).
 */
const catchSaysWhy = {
  meta: {
    type: /** @type {const} */ ('problem'),
    schema: [],
    messages: {
      why: 'Say why this error can be dropped, in a comment inside the catch, or catch it (`catch (err)`) and log it. See CLAUDE.md Lessons (#604).',
    },
  },
  /** @param {import('eslint').Rule.RuleContext} context */
  create: (context) => ({
    /** @param {import('estree').CatchClause} node */
    CatchClause(node) {
      if (!node.param && context.sourceCode.getCommentsInside(node.body).length === 0)
        context.report({ node, messageId: 'why' });
    },
  }),
};

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/out/**',
      '**/release/**',
      '**/coverage/**',
      '**/test-results/**',
      '**/playwright-report/**',
      '_site/**',
      '**/generated/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  // Words never become code or markup (docs/maintainers/security-standards.md, ASVS 1.2.1 and 1.3.2).
  {
    files: ['apps/*/src/**/*.{ts,tsx}', 'packages/*/src/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      'no-restricted-properties': [
        'error',
        ...['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'srcdoc'].map((property) => ({
          property,
          message: 'Words from outside could become markup. Use React, or textContent.',
        })),
      ],
    },
  },
  // Tests build deliberately broken inputs and index into results they just built:
  // `any` and `!` are allowed there (a wrong guess fails the test, which is the point).
  {
    files: ['**/*.test.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  // A property test's `assert` is a promise since fast-check 5: without `await`, the test ends
  // before its property has been checked, and a failure isn't pinned to the test.
  {
    files: ['packages/**/*.test.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "ExpressionStatement > CallExpression[callee.object.name='fc'][callee.property.name='assert']",
          message: 'Write `await fc.assert(…)` in an async test: it returns a promise.',
        },
      ],
    },
  },
  // No `any` in the pure packages (Definition of Done).
  {
    files: ['packages/core/**/*.ts', 'packages/vision/**/*.ts', 'packages/store/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['apps/desktop/src/renderer/**/*.{ts,tsx}'],
    languageOptions: {
      globals: { ...globals.browser },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  // Screens' wording comes from locales/en.json, never written straight into the markup (#64).
  {
    files: ['apps/desktop/src/renderer/src/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': [
        'error',
        {
          mode: 'jsx-only',
          'jsx-attributes': {
            include: [
              'label',
              'title',
              'placeholder',
              'description',
              'alt',
              'aria-label',
              'aria-description',
            ],
          },
          // Symbols, numbers and separators aren't words, nor are code values such as 'dark'.
          words: {
            exclude: [
              '^[\\s\\W\\d]*$',
              '^[a-z][a-z0-9_-]*$',
              // Colours: '#c92a2a', 'light-dark(#e3eefa, #1a3049)', 'var(--ts-info-bg)'.
              '^#[0-9a-fA-F]{3,8}$',
              '^light-dark\\(.*\\)$',
              '^var\\(--[a-z0-9-]+\\)$',
            ],
          },
        },
      ],
    },
  },
  // The main process logs what went wrong, or says why it needn't (#604).
  {
    files: ['apps/desktop/src/main/**/*.ts'],
    ignores: ['**/*.test.ts'],
    plugins: { tscore: { rules: { 'catch-says-why': catchSaysWhy } } },
    rules: { 'tscore/catch-says-why': 'error' },
  },
  // One place opens the laptop's file windows (#606).
  {
    files: ['apps/desktop/src/main/**/*.ts'],
    ignores: ['**/*.test.ts', 'apps/desktop/src/main/dialogs.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'MemberExpression[property.name=/^show(Open|Save)Dialog$/]',
          message:
            'Use chooseFile or chooseSave (dialogs.ts), and safeName (file-name.ts) for a suggested name. See CLAUDE.md Lessons (#606).',
        },
      ],
    },
  },
  // Reuse before you build (CLAUDE.md → Lessons, #340): Mantine components and theme tokens,
  // never a hand-made button or a one-off colour. A justified exception says why on its line.
  {
    files: ['apps/desktop/src/renderer/src/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXOpeningElement[name.name='button']",
          message:
            "Use Mantine's Button, ActionIcon or UnstyledButton (or BackButton / StepButtons / ComingSoonButton), not a raw <button>. See CLAUDE.md → Reuse before you build.",
        },
        {
          selector:
            "JSXElement[openingElement.name.name='Button']:has(JSXOpeningElement > JSXAttribute[name.name='onClick'] > JSXExpressionContainer > Identifier[name='onBack']):not(:has(CallExpression[callee.name='t'] > Literal[value=/\\.(done|finish)$/]))",
          message:
            "A button that leaves the screen is BackButton (top left, above the title). The only other Button calling onBack is a finishing 'Done' (a t('….done') label). See CLAUDE.md Lessons (#157, #427).",
        },
        ...['', 'ConditionalExpression > '].flatMap((within) =>
          ['callee.name', 'callee.property.name'].map((callee) => ({
            selector: `CallExpression[callee.name=/^(set[A-Z].*|say|onStatus)$/] > ${within}CallExpression[${callee}='t']`,
            message:
              "Don't keep finished words: they stay in the old language when it's changed. Use useWords() and give it (t) => t('…') (words.ts). See CLAUDE.md Lessons (#310).",
          })),
        ),
        {
          selector:
            "JSXElement[openingElement.name.name='Kbd'] :matches(JSXText, Literal)[value=/^\\s*(Enter|Esc|Escape|Backspace)\\s*$/]",
          message:
            "A named key is t('keys.enter'), t('keys.esc') or t('keys.backspace'): keyboards name them differently. Single letters are fine. See docs/design-system.md → Keys (#605).",
        },
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'Words from outside could become markup. Let React show them as text.',
        },
        {
          selector: "JSXAttribute[name.name='style'] Literal[value=/#[0-9a-fA-F]{3}/]",
          message:
            "No hex colours in style: use a Mantine colour prop or a CSS variable from theme.ts (e.g. 'var(--mantine-color-red-7)').",
        },
        {
          selector:
            "JSXAttribute[name.name='style'] Property[key.name=/^(margin|padding)/] > Literal[value=/[0-9]px/]",
          message:
            'No pixel margins or padding in style: use Mantine\'s p/m props on the scale (p="sm", mt="xs"…) or var(--mantine-spacing-*). See docs/design-system.md → Spacing (#342).',
        },
        {
          selector:
            "JSXAttribute[name.name='style'] Property[key.name=/^(margin|padding)/] > Literal[raw=/^[1-9]/]",
          message:
            'No pixel margins or padding in style: use Mantine\'s p/m props on the scale (p="sm", mt="xs"…) or var(--mantine-spacing-*). See docs/design-system.md → Spacing (#342).',
        },
      ],
    },
  },
  // BackButton is the one place that builds the leave-the-screen button.
  {
    files: ['apps/desktop/src/renderer/src/BackButton.tsx'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  // A drawing of the printed scorecard: its colours are the paper's and ink's, not the theme's.
  {
    files: ['apps/desktop/src/renderer/src/cards/CardPreview.tsx'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  prettier,
);
