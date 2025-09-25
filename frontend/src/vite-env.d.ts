/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ERPNEXT_URL: string
  readonly VITE_SITE_NAME: string
  readonly VITE_SOCKET_PORT: string
  readonly VITE_BASE_PATH: string
  // more env variables...
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
