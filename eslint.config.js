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

export default [
  {
    ignores: ["node_modules/**", ".cloudflare/**", "drizzle/**", "test-results/**", "public/**"],
  },
  {
    files: ["src/**/*.{ts,tsx}", "app/**/*.{ts,tsx}", "api/**/*.{ts,tsx}"],
    languageOptions,
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: {
      "react-hooks/rules-of-hooks": "error",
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
    files: ["tests/**/*.{ts,tsx}"],
    languageOptions,
    rules: {
      "no-debugger": "error",
    },
  },
];
