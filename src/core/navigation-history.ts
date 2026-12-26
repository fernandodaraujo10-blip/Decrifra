import { useEffect, useRef } from 'react';

interface BackLayerEntry {
  id: string;
  onBack: () => void;
}

const backStack: BackLayerEntry[] = [];
let listenerAttached = false;
let ignoredPopCount = 0;
let seqCounter = 0;

function handlePopState() {
  if (ignoredPopCount > 0) {
    ignoredPopCount -= 1;
    return;
  }
  const top = backStack.pop();
  if (top) {
    top.onBack();
  }
}

function ensureListener() {
  if (listenerAttached || typeof window === 'undefined') return;
  window.addEventListener('popstate', handlePopState);
  listenerAttached = true;
}

export function pushBackLayer(name: string, onBack: () => void): string {
  ensureListener();
  const id = `${name}-${++seqCounter}`;
  backStack.push({ id, onBack });
  try {
    if (typeof window !== 'undefined' && window.history?.pushState) {
      window.history.pushState({ ...(window.history.state || {}), decifraLayerId: id }, '');
    }
  } catch {
    // Ambientes restritos sem pushState ignoram silenciosamente
  }
  return id;
}

export function removeBackLayer(id: string) {
  const idx = backStack.findIndex((item) => item.id === id);
  if (idx === -1) return;
  const isTop = idx === backStack.length - 1;
  backStack.splice(idx, 1);

  try {
    if (
      isTop &&
      typeof window !== 'undefined' &&
      window.history?.state?.decifraLayerId === id &&
      typeof window.history.back === 'function'
    ) {
      ignoredPopCount += 1;
      window.history.back();
    }
  } catch {
    // Ignora erro em ambiente sem history.back
  }
}

export function updateBackLayerHandler(id: string, onBack: () => void) {
  const found = backStack.find((item) => item.id === id);
  if (found) {
    found.onBack = onBack;
  }
}

export function __resetBackStackForTests() {
  backStack.length = 0;
  ignoredPopCount = 0;
}

/**
 * Registra uma tela, aba ou modal na History API do navegador para que o botão
 * Voltar nativo do celular (Android/iOS/PWA) volte apenas um passo em vez de sair do app.
 */
export function useBackLayer(active: boolean, name: string, onBack: () => void) {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  const layerIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!active) return;
    const id = pushBackLayer(name, () => onBackRef.current());
    layerIdRef.current = id;
    return () => {
      if (layerIdRef.current) {
        removeBackLayer(layerIdRef.current);
        layerIdRef.current = null;
      }
    };
  }, [active, name]);

  useEffect(() => {
    if (layerIdRef.current) {
      updateBackLayerHandler(layerIdRef.current, () => onBackRef.current());
    }
  });
}
