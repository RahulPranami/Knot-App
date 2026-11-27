/**
 * Shared base64 string -> Uint8Array decoder for React Native / Hermes Supabase Storage uploads.
 */
export function decodeBase64Bytes(base64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const cleaned = base64.replace(/[^A-Za-z0-9+/]/g, '');
  const len = Math.floor((cleaned.length * 3) / 4);
  const bytes = new Uint8Array(len);
  let p = 0;
  for (let i = 0; i < cleaned.length; i += 4) {
    const e1 = chars.indexOf(cleaned[i]);
    const e2 = chars.indexOf(cleaned[i + 1]);
    const e3 = chars.indexOf(cleaned[i + 2]);
    const e4 = chars.indexOf(cleaned[i + 3]);
    if (e1 < 0 || e2 < 0) break;
    bytes[p++] = (e1 << 2) | (e2 >> 4);
    if (e3 >= 0 && p < len) bytes[p++] = ((e2 & 15) << 4) | (e3 >> 2);
    if (e4 >= 0 && p < len) bytes[p++] = ((e3 & 3) << 6) | e4;
  }
  return bytes;
}
