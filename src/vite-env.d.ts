/// <reference types="vite/client" />

/** File names of the GLB models present in public/models at build time (see vite.config.ts). */
declare module 'virtual:field-models' {
  const files: string[];
  export default files;
}

interface ImportMetaEnv {
  readonly VITE_FIREBASE_GATE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
