export const productZipMaxBytes = 200 * 1024 * 1024;
export const productZipChunkBytes = 4 * 1024 * 1024;
export const productZipUploadLifetimeMs = 24 * 60 * 60 * 1000;

export function hasZipSignature(bytes: Uint8Array) {
  return bytes[0] === 0x50 && bytes[1] === 0x4b && [0x03, 0x05, 0x07].includes(bytes[2]) && [0x04, 0x06, 0x08].includes(bytes[3]);
}
