import { readFileSync } from "fs"
import path from "path"
import { defineConfig, type UserConfig } from "vite"

export default defineConfig(({ mode }) => {
  if (mode === "main") {
    return defineMainConfig()
  }
  if (mode === "renderer") {
    return defineRendererConfig()
  }
  throw new Error(`Unsupported Vite config mode: ${mode}`)
})

/**
 * The update feed for this build, from app.updateServerUrl in mobrowser.conf.json.
 * Drover sets it for release builds; the repository keeps it empty, which turns
 * update checks off.
 */
function updateServerUrl(): string {
  const conf = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "./mobrowser.conf.json"), "utf8"))
  const url: unknown = conf?.app?.updateServerUrl ?? ""
  if (typeof url !== "string") throw new Error("app.updateServerUrl in mobrowser.conf.json must be a string")
  return url.trim()
}

function defineMainConfig(): UserConfig {
  return {
    root: path.resolve(import.meta.dirname, "./src/main"),
    define: {
      __UPDATE_SERVER_URL__: JSON.stringify(updateServerUrl()),
    },
    build: {
      target: "esnext",
      outDir: path.resolve(import.meta.dirname, "./out/main"),
      emptyOutDir: true,
      sourcemap: true,
      lib: {
        entry: path.resolve(import.meta.dirname, "./src/main/index.ts"),
        formats: ["es"],
        fileName: () => "index.js",
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src/main"),
      },
    },
    server: {
      forwardConsole: {
        unhandledErrors: true,
        logLevels: ['warn', 'error'],
      },
    },
  }
}


function defineRendererConfig(): UserConfig {
  return {
    root: path.resolve(import.meta.dirname, "./src/renderer"),
    build: {
      outDir: path.resolve(import.meta.dirname, "./out/renderer"),
      emptyOutDir: true,
      sourcemap: true,
    },
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src/renderer"),
      },
    },
    server: {
      forwardConsole: {
        unhandledErrors: true,
        logLevels: ['warn', 'error'],
      },
    },
  }
}
