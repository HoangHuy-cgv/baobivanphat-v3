import path from "node:path";

import babelParser from "@babel/eslint-parser";
import reactHooks from "eslint-plugin-react-hooks";

const MODULES_DIR = path.resolve(import.meta.dirname, "src", "modules");

function moduleOf(filePath) {
  const rel = path.relative(MODULES_DIR, filePath);
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
  const [mod] = rel.split(path.sep);
  return mod || null;
}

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

const noCrossModuleInternals = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      internal:
        "Cross-module imports must go through '../{{target}}/public.ts'. Do not import '{{rest}}'.",
    },
  },
  create(context) {
    const filename = context.filename;
    const current = moduleOf(filename);
    if (!current) return {};
    const dir = path.dirname(filename);

    function checkSource(node, source) {
      if (!source || typeof source.value !== "string" || !source.value.startsWith(".")) return;
      const resolved = path.resolve(dir, source.value);
      const rel = path.relative(MODULES_DIR, resolved);
      if (rel.startsWith("..") || path.isAbsolute(rel)) return;
      const parts = rel.split(path.sep);
      const target = parts[0];
      if (!target || target === current) return;
      const subpath = parts.slice(1).join("/");
      if (subpath === "public.ts" || subpath === "public" || subpath === "public.css") return;
      context.report({
        node: source,
        messageId: "internal",
        data: { target, rest: `${target}/${subpath}` },
      });
    }

    return {
      ImportDeclaration(node) {
        checkSource(node, node.source);
      },
      ExportNamedDeclaration(node) {
        if (node.source) checkSource(node, node.source);
      },
      ExportAllDeclaration(node) {
        checkSource(node, node.source);
      },
      ImportExpression(node) {
        if (node.source.type === "Literal") checkSource(node, node.source);
      },
    };
  },
};

const noRawViewJson = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      rawJson:
        "Browser views cannot call raw response.json(). Use readJson or tryReadJson from platform/public.ts.",
    },
  },
  create(context) {
    return {
      // #readJson
      "CallExpression[callee.property.name='json']"(node) {
        context.report({ node, messageId: "rawJson" });
      },
    };
  },
};

const noTestSkip = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      skipped: "Do not skip, focus, or silence tests with .skip/.only/.todo.",
    },
  },
  create(context) {
    return {
      // #no-test-skip
      "CallExpression[callee.object.name=/^(test|it|describe)$/][callee.property.name=/^(skip|only|todo|fixme)$/]"(
        node,
      ) {
        context.report({ node, messageId: "skipped" });
      },
    };
  },
};

const baseRestrictedSyntax = [
  {
    // #no-explicit-any
    selector: "TSAnyKeyword",
    message: "Do not use 'any'. Model explicit types or decode 'unknown' with platform/decode.ts.",
  },
  {
    selector: "CallExpression[callee.name='useEffect']",
    message:
      "useEffect is banned here. Load data in a React Router loader, write in an action, derive state during render or in pure calculators, and run side effects in event handlers. (Lauren Tan, Talk 21/09/2026)",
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
];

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
      local: {
        rules: {
          "no-suppressions": noSuppressions,
          "no-cross-module-internals": noCrossModuleInternals,
          "no-raw-view-json": noRawViewJson,
          "no-test-skip": noTestSkip,
        },
      },
    },
    rules: {
      "local/no-suppressions": "error",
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
      "react-hooks/exhaustive-deps": "error",
      "no-restricted-syntax": ["error", ...baseRestrictedSyntax],
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message:
            "Browser code cannot read process.env. Read import.meta.env, or move the value behind a server loader.",
        },
        {
          object: "window",
          property: "fetch",
          message: "Use apiFetch from platform/public.ts instead of raw window.fetch.",
        },
        {
          object: "globalThis",
          property: "fetch",
          message: "Use apiFetch from platform/public.ts instead of raw globalThis.fetch.",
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
    files: ["src/**/*.{ts,tsx}", "app/**/*.{ts,tsx}"],
    ignores: [
      "src/modules/platform/views/fit-page.ts",
      "**/*.test.{ts,tsx}",
    ],
    languageOptions,
    rules: {
      "no-restricted-syntax": [
        "error",
        ...baseRestrictedSyntax,
        {
          // #no-imperative-timers
          selector:
            "CallExpression[callee.name=/^(useLayoutEffect|setTimeout|setInterval|requestAnimationFrame|requestIdleCallback)$/], CallExpression[callee.property.name=/^(useLayoutEffect|setTimeout|setInterval|requestAnimationFrame|requestIdleCallback)$/]",
          message:
            "Imperative timer and layout hooks (useLayoutEffect, setTimeout, setInterval, requestAnimationFrame, requestIdleCallback) are banned in browser modules. Derive during render, act in handlers, or size SVG text via platform fit-page.ts.",
        },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}", "app/**/*.{ts,tsx}"],
    ignores: [
      "src/modules/platform/views/read-json.ts",
      "src/modules/platform/views/read-json.test.ts",
    ],
    languageOptions,
    rules: {
      "no-restricted-globals": [
        "error",
        {
          name: "fetch",
          message: "Use apiFetch from platform/public.ts instead of raw fetch().",
        },
      ],
    },
  },
  {
    files: ["src/modules/**/*.{ts,tsx}"],
    languageOptions,
    rules: {
      "local/no-cross-module-internals": "error",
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
                "**/service/**",
                "**/service",
                "**/schema/**",
                "**/schema",
                "**/schema.ts",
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
              group: ["**/views/**", "**/public*", "**/*.tsx"],
              message:
                "Pure domain model/ cannot import UI views, .tsx, or public barrels (Dune 1-way dependency).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/modules/*/views/**/*.{ts,tsx}"],
    ignores: [
      "src/modules/*/views/**/*.test.{ts,tsx}",
      "src/modules/platform/views/read-json.ts",
    ],
    languageOptions,
    rules: {
      "local/no-raw-view-json": "error",
    },
  },
  {
    files: ["tests/**/*.{ts,tsx}", "src/**/*.test.{ts,tsx}", "api/**/*.test.{ts,tsx}"],
    languageOptions,
    rules: {
      "local/no-test-skip": "error",
    },
  },
  {
    files: ["tests/**/*.{ts,tsx}"],
    languageOptions,
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "TSAnyKeyword",
          message: "Do not use 'any' in tests. Use domain types or 'unknown'.",
        },
      ],
      "no-debugger": "error",
      "no-restricted-imports": [
        "error",
        {
          patterns: ["*baobivanphat-v1*", "@/app/**"],
        },
      ],
    },
  },
  {
    files: ["tests/e2e/*.spec.ts"],
    languageOptions,
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              // #fixture-only
              name: "@playwright/test",
              message:
                "Import test, expect, and Playwright types from './fixture.ts' so runtime/5xx guards run automatically.",
            },
          ],
          patterns: ["*baobivanphat-v1*", "@/app/**"],
        },
      ],
    },
  },
];
