/** Files bundled as text by electron-vite (`?raw`). */
declare module '*?raw' {
  const text: string;
  export default text;
}

/** Build-time settings electron-vite gives the main process (MAIN_VITE_*). */
interface ImportMetaEnv {
  /** Entry Place's client ID for tScore (ADR 0017): a release secret, never committed. */
  readonly MAIN_VITE_ENTRY_PLACE_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
