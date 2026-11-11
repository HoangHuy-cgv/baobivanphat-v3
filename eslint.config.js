import babelParser from "@babel/eslint-parser";
import reactHooks from "eslint-plugin-react-hooks";

const languageOptions = {
  parser: babelParser,
  parserOptions: {
    requireConfigFile: false,
    ecmaVersion: "latest",
    sourceType: "module",
    ecmaFeatures: { jsx: true },
    babelOptions: {
      presets: ["@babel/preset-typescript", ["@babel/preset-react", { runtime: "automatic" }]],
    },
  },
};

const noSuppressions = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      banned:
        "Do not silence a check with {{text}}. Fix the cause, or move the rule to AGENTS.md §3 as a counted risk.",
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (/@ts-ignore|@ts-expect-error|eslint-disable/.test(comment.value)) {
            context.report({
              loc: comment.loc,
              messageId: "banned",
              data: { text: comment.value.trim().split("\n")[0] },
            });
          }
        }
      },
    };
  },
};

export default [
  {
    ignores: ["node_modules/**", ".cloudflare/**", "drizzle/**", "test-results/**", "public/**"],
  },
  {
    files: [
      "src/**/*.{ts,tsx}",
      "app/**/*.{ts,tsx}",
      "api/**/*.{ts,tsx}",
      "tests/**/*.{ts,tsx}",
    ],
    languageOptions,
    plugins: {
      local: { rules: { "no-suppressions": noSuppressions } },
    },
    rules: {
      "local/no-suppressions": "error",
      "no-warning-comments": ["error", { terms: ["todo", "fixme"], location: "anywhere" }],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}", "app/**/*.{ts,tsx}", "api/**/*.{ts,tsx}"],
    languageOptions,
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.name='useEffect']",
          message:
            "useEffect is banned in Dune. Derive state during render or in pure calculators; trigger side effects in event handlers. (Lauren Tan, Talk 21/09/2026)",
        },
        {
          selector: "ImportDeclaration[source.value=/baobivanphat-v1|^@\\/app\\//]",
          message:
            "Never import or copy baobivanphat-v1 code or '@/app/*' aliases. Reference v1 strictly for UI layout; organize architecture after ERPNext.",
        },
        {
          selector: "ImportExpression[source.value=/baobivanphat-v1|^@\\/app\\//]",
          message:
            "Never dynamically import baobivanphat-v1 code or '@/app/*' aliases. Reference v1 strictly for UI layout; organize architecture after ERPNext.",
        },
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message:
            "Browser code cannot read process.env. Read import.meta.env, or move the value behind a server loader.",
        },
      ],
      eqeqeq: ["error", "smart"],
      "no-var": "error",
      "prefer-const": "error",
      "no-debugger": "error",
      "no-constant-binary-expression": "error",
      "no-self-compare": "error",
    },
  },
  {
    files: ["src/modules/**/*.{ts,tsx}"],
    languageOptions,
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../../*/{model,service,views,schema}*",
                "*/platform/model*",
                "*/platform/service*",
                "*/platform/views*",
                "*/platform/schema*",
                "*/access/model*",
                "*/access/service*",
                "*/access/views*",
                "*/access/schema*",
                "*/catalog/model*",
                "*/catalog/service*",
                "*/catalog/views*",
                "*/catalog/schema*",
                "*/sales/model*",
                "*/sales/service*",
                "*/sales/views*",
                "*/sales/schema*",
                "*/money/model*",
                "*/money/service*",
                "*/money/views*",
                "*/money/schema*",
                "*/purchase/model*",
                "*/purchase/service*",
                "*/purchase/views*",
                "*/purchase/schema*",
                "*/production/model*",
                "*/production/service*",
                "*/production/views*",
                "*/production/schema*",
                "*/inventory/model*",
                "*/inventory/service*",
                "*/inventory/views*",
                "*/inventory/schema*",
                "*/delivery/model*",
                "*/delivery/service*",
                "*/delivery/views*",
                "*/delivery/schema*",
                "*/print/model*",
                "*/print/service*",
                "*/print/views*",
                "*/print/schema*",
                "*/unit/model*",
                "*/unit/service*",
                "*/unit/views*",
                "*/unit/schema*",
              ],
              message:
                "Cross-module imports must go through '../<module>/public.ts'. Do not import another module's internal model/, service/, views/, or schema.ts.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/modules/*/views/**/*.{ts,tsx}"],
    languageOptions,
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "drizzle-orm",
              message:
                "Browser views cannot import drizzle-orm directly. Move DB queries to '../service/' and expose them via '../routes.ts'.",
            },
          ],
          patterns: [
            {
              group: [
                "**/service/*",
                "**/service",
                "**/schema/*",
                "**/schema",
                "*/service/*",
                "../service/*",
                "./service/*",
                "*/schema",
                "../schema",
                "./schema",
              ],
              message:
                "Browser views cannot import server service/ or schema.ts directly. Fetch via HTTP routes ('../routes.ts') or import pure types/helpers from '../model/' or '../public.ts'.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/modules/*/model/**/*.{ts,tsx}"],
    languageOptions,
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["*/views/*", "*/public*", "../public*", "./public*", "*.tsx"],
              message:
                "Pure domain model/ cannot import UI views, .tsx, or public barrels (Dune 1-way dependency).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["tests/**/*.{ts,tsx}"],
    languageOptions,
    rules: {
      "no-debugger": "error",
      "no-restricted-imports": [
        "error",
        {
          patterns: ["*baobivanphat-v1*", "@/app/**"],
        },
      ],
    },
  },
];
