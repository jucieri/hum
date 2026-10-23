// QUESTION(Q6): Only the Node APIs used by tests; no unlisted type package.
declare module 'node:fs' {
  interface DirectoryEntry {
    name: string;
    isDirectory(): boolean;
  }
  export function readFileSync(path: string): Uint8Array;
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function readdirSync(path: string): string[];
  export function readdirSync(
    path: string,
    options: { withFileTypes: true },
  ): DirectoryEntry[];
}

declare module 'node:path' {
  export function resolve(...paths: string[]): string;
}

declare module 'node:url' {
  export function pathToFileURL(path: string): URL;
}

declare module 'node:crypto' {
  interface Hash {
    update(data: Uint8Array | string): Hash;
    digest(encoding: 'hex'): string;
  }
  export function createHash(algorithm: 'sha256'): Hash;
}
declare module 'node:zlib' {
  export function gzipSync(data: Uint8Array): Uint8Array;
}
declare module 'node:process' {
  export const env: Record<string, string | undefined>;
}
