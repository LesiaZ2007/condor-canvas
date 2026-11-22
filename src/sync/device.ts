/** A plain name for a device, from its browser's user agent ("Android tablet · Chrome"). */
export function deviceName(ua: string, touchPoints: number): string {
  let kind: string;
  if (/Android/.test(ua)) kind = /Mobile/.test(ua) ? "Android phone" : "Android tablet";
  else if (/iPhone/.test(ua)) kind = "iPhone";
  else if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) kind = "iPad";
  else if (/CrOS/.test(ua)) kind = "Chromebook";
  else if (/Windows/.test(ua)) kind = "Windows computer";
  else if (/Macintosh/.test(ua)) kind = "Mac";
  else if (/Linux/.test(ua)) kind = "Linux computer";
  else return "Computer";
  const browser = /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /Edg(A|iOS)?\//.test(ua) ? "Edge"
    : /Firefox|FxiOS/.test(ua) ? "Firefox"
    : /OPR\//.test(ua) ? "Opera"
    : /Chrome|CriOS/.test(ua) ? "Chrome"
    : /Safari/.test(ua) ? "Safari" : "";
  return browser ? `${kind} · ${browser}` : kind;
}

/** A random id for this device's place on a sync. */
export function newDeviceId(): string {
  const a = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => a[b % 36]).join("");
}

export const DEVICE_ID_RE = /^[a-z0-9]{8,40}$/;
