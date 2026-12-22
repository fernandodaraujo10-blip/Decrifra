/**
 * Camada de integração com Google Play Billing via Digital Goods API (TWA).
 * Permite manter o Mercado Pago na Web/Desktop e usar Google Play Billing no app Android da Play Store.
 */

import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import type { FrontendPlanId } from './authAndBilling';

export const PLAY_BILLING_METHOD = 'https://play.google.com/billing';

/**
 * IDs de assinatura (SKUs) a serem cadastrados no Google Play Console
 * em: Monetizar > Produtos > Assinaturas.
 */
export const PLAY_PRODUCT_IDS: Record<FrontendPlanId, string> = {
  monthly: 'decifra_mensal',
  quarterly: 'decifra_trimestral',
  semiannual: 'decifra_semestral',
  annual: 'decifra_anual',
};

interface DigitalGoodsService {
  getDetails(itemIds: string[]): Promise<Array<{
    itemId: string;
    title: string;
    description: string;
    price: { currency: string; value: string };
  }>>;
  listPurchases(): Promise<Array<{ itemId: string; purchaseToken: string }>>;
  consume?(purchaseToken: string): Promise<void>;
}

declare global {
  interface Window {
    getDigitalGoodsService?: (serviceProvider: string) => Promise<DigitalGoodsService>;
  }
}

/**
 * Detecta se o app está sendo executado dentro do TWA instalado pela Google Play Store.
 */
export function isRunningInTwa(): boolean {
  if (typeof window === 'undefined') return false;
  const referrerIsAndroidApp =
    typeof document !== 'undefined' && document.referrer.startsWith('android-app://');
  const hasDigitalGoodsApi = typeof window.getDigitalGoodsService === 'function';
  return referrerIsAndroidApp || hasDigitalGoodsApi;
}

/**
 * Retorna a instância da Digital Goods API do Google Play (quando disponível no TWA).
 */
export async function getPlayBillingService(): Promise<DigitalGoodsService | null> {
  if (typeof window === 'undefined' || typeof window.getDigitalGoodsService !== 'function') {
    return null;
  }
  try {
    return await window.getDigitalGoodsService(PLAY_BILLING_METHOD);
  } catch {
    return null;
  }
}

/**
 * Inicia uma compra de assinatura usando o Google Play Billing dentro do TWA.
 * Retorna o purchaseToken para validação server-side via Google Play Developer API.
 */
export async function startPlayStorePurchase(planId: FrontendPlanId): Promise<{
  sku: string;
  purchaseToken: string;
}> {
  const service = await getPlayBillingService();
  if (!service) {
    throw new Error('Google Play Billing indisponível neste dispositivo.');
  }

  const sku = PLAY_PRODUCT_IDS[planId];
  const paymentMethods: PaymentMethodData[] = [
    {
      supportedMethods: PLAY_BILLING_METHOD,
      data: { sku },
    },
  ];

  // O preço exibido ao usuário vem diretamente da Google Play Store
  const paymentDetails: PaymentDetailsInit = {
    total: {
      label: 'Assinatura Decifra Premium',
      amount: { currency: 'BRL', value: '0' },
    },
  };

  const request = new PaymentRequest(paymentMethods, paymentDetails);
  const response = await request.show();
  const details = response.details as { purchaseToken?: string };

  if (!details?.purchaseToken) {
    await response.complete('fail');
    throw new Error('Não foi possível obter o token da compra na Google Play.');
  }

  await response.complete('success');
  return { sku, purchaseToken: details.purchaseToken };
}

/**
 * Envia o token da compra do Google Play para validação server-side e ativação do Premium.
 */
export async function confirmPlayPurchase(sku: string, purchaseToken: string): Promise<'free' | 'premium'> {
  const call = httpsCallable(functions, 'verifyPlayPurchase');
  const res = await call({ sku, purchaseToken });
  const data = res.data as { plan?: string };
  return data?.plan === 'premium' ? 'premium' : 'free';
}
