export type StorageBackend = "kv" | "r2";

export const KV_MAX_AUDIO_BYTES = 24 * 1024 * 1024;
export const R2_MAX_AUDIO_BYTES = 80 * 1024 * 1024;
export const MAX_COVER_BYTES = 10 * 1024 * 1024;

export function maxAudioBytesFor(backend: StorageBackend): number {
  return backend === "r2" ? R2_MAX_AUDIO_BYTES : KV_MAX_AUDIO_BYTES;
}

export type MediaObjectMetadata = {
  contentType: string;
  byteLength: number;
  contentDisposition?: string;
};

export function mediaObjectMetadata(
  contentType: string,
  byteLength: number,
  contentDisposition?: string,
): MediaObjectMetadata {
  return {
    contentType,
    byteLength,
    ...(contentDisposition ? { contentDisposition } : {}),
  };
}

export function validStoredByteLength(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}
