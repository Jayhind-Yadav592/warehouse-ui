/// <reference types="vite/client" />

declare const __WAREFLOW_API_BASE_URL__: string | undefined;
declare const __WAREFLOW_BASE_PATH__: string | undefined;

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly REACT_APP_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
