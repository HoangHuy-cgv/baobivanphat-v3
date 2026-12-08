import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const TYPST_COMPILER_WASM_VIRTUAL_ID = "virtual:typst-compiler-wasm-bin";
const TYPST_COMPILER_WASM_RESOLVED_ID = `\0${TYPST_COMPILER_WASM_VIRTUAL_ID}`;
const TYPST_COMPILER_WASM_SERVE_PATH = "/@typst-compiler.bin";
const TYPST_COMPILER_WASM_SOURCE = path.resolve(
  import.meta.dirname,
  "node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm",
);

const SAFE_WASM_DISPATCHER_PREAMBLE = `const __safeWasmFunc = (body) => {
  if (body === "return this") return () => globalThis;
  if (body === "return 0") return () => 0;
  if (body === "return true") return () => true;
  const errMatch = /^throw new Error\\(['"](.+?)['"]\\)$/.exec(body);
  if (errMatch) {
    const msg = errMatch[1];
    return () => { throw new Error(msg); };
  }
  throw new Error(\`Disallowed wasm-bindgen dynamic function: \${body}\`);
};
const __safeWasmFunc2 = (param, body) => {
  if (body === \`return \${param}\`) return (p) => p;
  throw new Error(\`Disallowed wasm-bindgen dynamic function(\${param}): \${body}\`);
};
`;

function typstWasmPlugin(): Plugin {
  let isBuild = false;
  let cachedDevGz: Buffer | null = null;

  return {
    name: "typst-wasm",
    config() {
      return {
        optimizeDeps: {
          exclude: [
            "@myriaddreamin/typst-ts-web-compiler",
            "@myriaddreamin/typst-ts-renderer",
          ],
        },
      };
    },
    configResolved(config) {
      isBuild = config.command === "build";
    },
    resolveId(id) {
      if (id === TYPST_COMPILER_WASM_VIRTUAL_ID) {
        return TYPST_COMPILER_WASM_RESOLVED_ID;
      }
      return null;
    },
    load(id) {
      if (id !== TYPST_COMPILER_WASM_RESOLVED_ID) return null;
      if (!isBuild) {
        return `export default ${JSON.stringify(TYPST_COMPILER_WASM_SERVE_PATH)};`;
      }
      const gz = zlib.gzipSync(fs.readFileSync(TYPST_COMPILER_WASM_SOURCE), {
        level: 9,
      });
      const refId = this.emitFile({
        type: "asset",
        name: "typst-compiler.bin",
        source: gz,
      });
      return `export default import.meta.ROLLUP_FILE_URL_${refId};`;
    },
    configureServer(server) {
      server.middlewares.use(TYPST_COMPILER_WASM_SERVE_PATH, (_req, res) => {
        cachedDevGz ??= zlib.gzipSync(
          fs.readFileSync(TYPST_COMPILER_WASM_SOURCE),
          { level: 1 },
        );
        res.setHeader("Content-Type", "application/octet-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.end(cachedDevGz);
      });
    },
    transform(code, id) {
      const cleanId = id.split("?")[0] ?? "";
      if (
        !cleanId.endsWith("typst_ts_web_compiler.mjs") &&
        !cleanId.endsWith("typst_ts_renderer.mjs")
      ) {
        return null;
      }
      let next = code.replaceAll(
        "new Function(getStringFromWasm0(arg0, arg1), getStringFromWasm0(arg2, arg3))",
        "__safeWasmFunc2(getStringFromWasm0(arg0, arg1), getStringFromWasm0(arg2, arg3))",
      );
      next = next.replaceAll(
        "new Function(getStringFromWasm0(arg0, arg1))",
        "__safeWasmFunc(getStringFromWasm0(arg0, arg1))",
      );
      if (next === code) return null;
      return {
        code: `${SAFE_WASM_DISPATCHER_PREAMBLE}${next}`,
        map: null,
      };
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    typstWasmPlugin(),
    cloudflare({
      inspectorPort: false,
      persistState:
        process.env.CF_STATE_DIR !== undefined &&
        process.env.CF_STATE_DIR !== ""
          ? { path: process.env.CF_STATE_DIR }
          : true,
    }),
  ],
  server: {
    watch: {
      ignored: ["**/.*.tmpdir/**", "**/.*.tmpdir", "**/.audit/**", "**/.audit"],
    },
  },
});
