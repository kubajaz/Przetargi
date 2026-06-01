/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_TED_API_KEY: string
  readonly VITE_TED_API_BASE: string
  readonly VITE_GRAPH_API_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
