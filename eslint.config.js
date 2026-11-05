import babelParser from "@babel/eslint-parser";
import reactHooks from "eslint-plugin-react-hooks";

const citation = /(?:^|\s)(?:docs\/business\/)?[a-z-]+\.md\s+§\S+/;

const noComments = {
  meta: {
    type: "problem",
    docs: { description: "F2: a comment must cite a docs/business section." },
    schema: [],
    messages: {
      banned:
        "Comment banned (F2). Keep the reason in docs/business or docs/decisions.tsv; a comment is allowed only when it cites a docs/business section such as `// flow.md §2`.",
    },
  },
  create(context) {
    const source = context.sourceCode ?? context.getSourceCode();
    return {
      Program() {
        const comments = source.getAllComments().filter((comment) => comment.type !== "Shebang");
        let block = [];
        const flush = () => {
          if (block.length === 0) return;
          const allowed = block.some((comment) => citation.test(comment.value));
          if (!allowed) {
            for (const comment of block) {
              context.report({ loc: comment.loc, messageId: "banned" });
            }
          }
          block = [];
        };
        for (const comment of comments) {
          const previous = block.at(-1);
          const adjacent =
            previous !== undefined && comment.loc.start.line <= previous.loc.end.line + 1;
          if (!adjacent) flush();
          block.push(comment);
        }
        flush();
      },
    };
  },
};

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
      house: { rules: { "no-comments": noComments } },
    },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "house/no-comments": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportDeclaration[source.value='react'] ImportSpecifier[imported.name='useEffect']",
          message:
            "useEffect is banned (F1). Use a route loader for data, an event handler for mutations, or native <dialog> for browser behaviour.",
        },
        {
          selector: "CallExpression[callee.name='useEffect']",
          message:
            "useEffect is banned (F1). Use a route loader for data, an event handler for mutations, or native <dialog> for browser behaviour.",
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
      "no-warning-comments": [
        "error",
        { terms: ["todo", "fixme", "xxx", "hack"], location: "anywhere" },
      ],
      "no-constant-binary-expression": "error",
      "no-self-compare": "error",
    },
  },
  {
    files: ["tests/**/*.{ts,tsx}"],
    languageOptions,
    rules: {
      "no-warning-comments": [
        "error",
        { terms: ["todo", "fixme", "xxx", "hack"], location: "anywhere" },
      ],
      "no-debugger": "error",
    },
  },
];
