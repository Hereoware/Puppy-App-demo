// =============================================================================
// PUSH NOTIFICATIONS (participant app)
// =============================================================================
// Registers the service worker (it shows reminders even when the app is
// closed) and connects this phone/browser to the participant's reminders.
// Backend routes: backend/reminders/routes.js
//
// iPhone: push only works in the HOME SCREEN app (Safari > Share > Add to Home
// Screen, iOS 16.4+), not in a Safari tab. The home screen app also has its own
// storage, so participants should enroll inside it (or restore with their
// recovery code).
// =============================================================================

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register("service-worker.js").catch((error) => {
    console.error("Service worker registration failed", error);
    return null;
  });
}

export function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function isInstalledApp() {
  return window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
}

/**
 * What this phone/browser can do right now.
 * @returns {"ready"|"needs-install"|"unsupported"|"blocked"|"insecure"}
 */
export function pushSupport() {
  if (!window.isSecureContext) return "insecure";
  if (isIos() && !isInstalledApp()) return "needs-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return "ready";
}

async function api(path, token, { method = "GET", body } = {}) {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
  return result;
}

function keyBytes(base64Url) {
  const base64 = (base64Url + "=".repeat((4 - (base64Url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

/** Is this phone/browser already receiving reminders? */
export async function isSubscribed() {
  if (pushSupport() !== "ready") return false;
  const registration = await navigator.serviceWorker.getRegistration();
  return Boolean(await registration?.pushManager.getSubscription());
}

/**
 * Ask for permission (must run from a tap) and connect this device.
 * @returns {Promise<"on"|"denied">}
 */
export async function enablePush(token) {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "denied";
  const registration = (await navigator.serviceWorker.getRegistration()) || (await registerServiceWorker());
  await navigator.serviceWorker.ready;
  const { publicKey } = await api("push/public-key", token);
  let subscription = await registration.pushManager.getSubscription();
  // A subscription made with another key (e.g. the server's keys changed) can't be used.
  if (subscription && subscription.options?.applicationServerKey) {
    const current = new Uint8Array(subscription.options.applicationServerKey);
    const wanted = keyBytes(publicKey);
    if (current.length !== wanted.length || current.some((byte, index) => byte !== wanted[index])) {
      await subscription.unsubscribe();
      subscription = null;
    }
  }
  subscription ||= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  await api("push/subscribe", token, { method: "POST", body: subscription.toJSON() });
  return "on";
}

export async function disablePush(token) {
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  await api("push/unsubscribe", token, { method: "POST", body: { endpoint: subscription.endpoint } }).catch(() => {});
  await subscription.unsubscribe();
}

/** @returns {Promise<{devices: number, delivered: number}>} */
export function sendTestPush(token) {
  return api("push/test", token, { method: "POST" });
}
