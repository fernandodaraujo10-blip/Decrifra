/**
 * Wrappers seguros para localStorage e sessionStorage.
 * Evitam crashes (SecurityError / QuotaExceededError) em abas anônimas restritas,
 * WebViews de redes sociais (Instagram/WhatsApp) ou dispositivos sem espaço livre.
 */

export function safeLocalGet(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeLocalSet(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, value);
  } catch {
    // Ignora silenciosamente quando o storage está indisponível ou cheio
  }
}

export function safeLocalClear(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.clear();
  } catch {
    // Ignora silenciosamente
  }
}

export function safeSessionGet(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSessionSet(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignora silenciosamente
  }
}

export function safeSessionRemove(key: string): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignora silenciosamente
  }
}
