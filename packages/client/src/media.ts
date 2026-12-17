/**
 * @kt/client — Encrypted Media
 *
 * Client-side media playback where the media is stored/transported encrypted and
 * decrypted in memory via the Web Crypto API (SubtleCrypto), then played back
 * from a blob URL so no direct media URL is ever exposed in markup.
 *
 * ⚠️ SECURITY REALITY CHECK (read before using):
 *   • Client-side encryption only protects media *at rest / in transit*. The
 *     decryption key must reach the client somehow (embedded, derived from a
 *     password, or fetched), so a determined attacker who can run JS in the
 *     page can obtain the key and the decrypted bytes.
 *   • Once decrypted and played, the media can be captured via screen
 *     recording, DevTools, browser extensions, or a camera pointed at the
 *     screen (the "analog hole"). None of that can be prevented from JS.
 *   • For real anti-piracy you need DRM (Encrypted Media Extensions /
 *     Widevine / FairPlay / PlayReady) with a license server. That is a
 *     separate, platform-specific infrastructure concern — this package does
 *     not implement DRM.
 *
 * This component raises the bar above "right-click → Save Video As" but does
 * NOT make media unstealable. Nothing client-side can.
 *
 * @example
 *   import { EncryptedMedia, generateMediaKey, encryptBlob } from '@kt/client';
 *
 *   const key = await generateMediaKey();           // store this somewhere only your app can reach
 *   const encrypted = await encryptBlob(videoBlob, key);  // do this at build/upload time
 *   // serve `encrypted` from your server; the client decrypts & plays it.
 *
 *   <EncryptedMedia
 *     src="/media/secret-video.enc"
 *     key={key}                       // pass as ArrayBuffer or base64 string
 *     controls={true}
 *     muted={false}
 *   />
 */

import {
  createElement,
  useState,
  useEffect,
  useRef,
  useCallback,
  type ReactNode,
} from 'react';

/** Shape of an encrypted media package produced by `encryptBlob`. */
export interface EncryptedMediaPackage {
  /** Base64-encoded IV (initialization vector), prepended/attached for decryption. */
  iv: string;
  /** Base64-encoded ciphertext (AES-GCM encrypted media bytes). */
  data: string;
  /** Original MIME type so we can reconstruct the blob for playback. */
  mimeType: string;
}

/** Props for `EncryptedMedia`. */
export interface EncryptedMediaProps {
  /** URL of the encrypted media package (JSON: { iv, data, mimeType }). */
  src: string;
  /** Decryption key: ArrayBuffer, Uint8Array, or base64 string. */
  key: ArrayBuffer | Uint8Array | string;
  /** Whether to show native media controls. */
  controls?: boolean;
  /** Whether to start muted. */
  muted?: boolean;
  /** Whether to autoplay (browsers often block this without user interaction). */
  autoPlay?: boolean;
  /** Whether to loop. */
  loop?: boolean;
  /** Fallback rendered while loading / on error. */
  fallback?: ReactNode;
  /** Additional attributes passed to the <audio>/<video> element. */
  className?: string;
  style?: Record<string, string | number>;
}

/** Import/derive a CryptoKey from raw key material (AES-GCM). */
async function importKey(key: ArrayBuffer | Uint8Array | string): Promise<CryptoKey> {
  const raw =
    typeof key === 'string'
      ? Uint8Array.from(atob(key), (c) => c.charCodeAt(0))
      : new Uint8Array(key);
  return crypto.subtle.importKey(
    'raw',
    raw as BufferSource,
    { name: 'AES-GCM' },
    false, // not extractable (best effort — still derivable from page JS)
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt a Blob, ArrayBuffer, or Uint8Array into an `EncryptedMediaPackage`
 * using AES-GCM. Do this at build/upload time, not in the browser, and ship the
 * `key` through a separate channel your app controls.
 *
 * @example
 *   const package = await encryptBlob(fileBlob, key);
 *   // POST { iv, data, mimeType } to your media server
 */
export async function encryptBlob(
  input: Blob | ArrayBuffer | Uint8Array,
  key: ArrayBuffer | Uint8Array | string
): Promise<EncryptedMediaPackage> {
  const cryptoKey = await importKey(key);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const arrayBuffer: ArrayBuffer =
    input instanceof ArrayBuffer
      ? input
      : input instanceof Blob
      ? await input.arrayBuffer()
      : input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    cryptoKey,
    arrayBuffer
  );
  return {
    iv: btoa(String.fromCharCode(...iv)),
    data: btoa(String.fromCharCode(...new Uint8Array(ciphertext))),
    mimeType: input instanceof Blob ? input.type : 'application/octet-stream',
  };
}

/**
 * Decrypt an `EncryptedMediaPackage` back into an ArrayBuffer using AES-GCM.
 */
export async function decryptPackage(
  pkg: EncryptedMediaPackage,
  key: ArrayBuffer | Uint8Array | string
): Promise<ArrayBuffer> {
  const cryptoKey = await importKey(key);
  const iv = Uint8Array.from(atob(pkg.iv), (c) => c.charCodeAt(0));
  const ciphertext = Uint8Array.from(atob(pkg.data), (c) => c.charCodeAt(0));
  return crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    cryptoKey,
    ciphertext as BufferSource
  );
}

/**
 * Generate a random 256-bit media key suitable for `encryptBlob` /
 * `EncryptedMedia`. Returns an ArrayBuffer; encode as base64 for storage.
 */
export async function generateMediaKey(): Promise<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(32)).buffer;
}

/**
 * `EncryptedMedia` — fetches an encrypted media package, decrypts it in memory,
 * and plays it from a blob URL.
 *
 * The decrypted bytes live only in memory (a revocable blob URL) and are never
 * written to disk or exposed as a direct media URL in the DOM.
 */
export function EncryptedMedia(props: EncryptedMediaProps) {
  const {
    src,
    key,
    controls = true,
    muted = false,
    autoPlay = false,
    loop = false,
    fallback,
    className,
    style,
  } = props;

  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [isAudio] = useState(() => /\.(mp3|wav|ogg|aac)(\?|$)/i.test(src));
  const blobUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Revoke any previous blob URL on unmount.
  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const load = useCallback(async () => {
    setError(null);
    setReady(false);
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch(src, { signal: controller.signal });
      if (!res.ok) throw new Error(`Media fetch failed: ${res.status}`);
      const pkg = (await res.json()) as EncryptedMediaPackage;
      const decrypted = await decryptPackage(pkg, key);
      const blob = new Blob([decrypted], { type: pkg.mimeType });
      const url = URL.createObjectURL(blob);
      blobUrlRef.current = url;
      setReady(true);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [src, key]);

  useEffect(() => {
    load();
  }, [load]);

  const Tag = isAudio ? 'audio' : 'video';

  const children: ReactNode[] = [];
  if (error) children.push(createElement('p', null, 'Error: ' + error));
  if (fallback) children.push(fallback);

  return createElement(
    Tag,
    {
      className,
      style,
      controls,
      muted,
      autoPlay: autoPlay && ready,
      loop,
      src: ready ? blobUrlRef.current! : undefined,
      onError: () => setError('Playback failed'),
      'aria-label': 'Encrypted media',
    },
    ...children
  );
}

export default {
  EncryptedMedia,
  encryptBlob,
  decryptPackage,
  generateMediaKey,
};
