import { createSign } from "node:crypto";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const PLAY_PACKAGE_NAME = "com.decifra.app";
const VALID_SKUS = new Set([
  "decifra_mensal",
  "decifra_trimestral",
  "decifra_semestral",
  "decifra_anual",
]);

/**
 * Secret opcional com o JSON da Service Account vinculada ao Google Play Console
 * (permissão: "Ver dados financeiros" / "Gerenciar pedidos e assinaturas").
 * Configure via: firebase functions:secrets:set PLAY_SERVICE_ACCOUNT_JSON
 */
const playServiceAccountJson = defineSecret("PLAY_SERVICE_ACCOUNT_JSON");

function base64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getGooglePlayAccessToken(serviceAccountRaw: string): Promise<string> {
  const sa = JSON.parse(serviceAccountRaw) as {
    client_email: string;
    private_key: string;
    token_uri?: string;
  };

  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      aud: sa.token_uri || "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
    })
  );

  const unsigned = `${header}.${claim}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  const signature = base64Url(signer.sign(sa.private_key));
  const assertion = `${unsigned}.${signature}`;

  const tokenRes = await fetch(sa.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error(`Falha OAuth Google Play (${tokenRes.status})`);
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    throw new Error("Access token ausente na resposta OAuth.");
  }
  return tokenData.access_token;
}

/**
 * Valida uma assinatura comprada via Google Play Billing (TWA / Digital Goods API)
 * e ativa o plano Premium do usuário no Firestore.
 */
export const verifyPlayPurchase = onCall(
  {
    region: "southamerica-east1",
    secrets: [playServiceAccountJson],
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Usuário não autenticado.");
    }

    const { sku, purchaseToken } = (request.data || {}) as {
      sku?: string;
      purchaseToken?: string;
    };

    if (!sku || !VALID_SKUS.has(sku) || !purchaseToken || purchaseToken.length < 10) {
      throw new HttpsError("invalid-argument", "Dados da compra Google Play inválidos.");
    }

    const saRaw = playServiceAccountJson.value();
    if (!saRaw) {
      throw new HttpsError(
        "failed-precondition",
        "Validação Google Play ainda não configurada no servidor (PLAY_SERVICE_ACCOUNT_JSON)."
      );
    }

    let accessToken: string;
    try {
      accessToken = await getGooglePlayAccessToken(saRaw);
    } catch (err) {
      console.error("Erro ao autenticar na Google Play Developer API:", err);
      throw new HttpsError("internal", "Erro ao autenticar com a Google Play.");
    }

    const verifyUrl =
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/` +
      `${PLAY_PACKAGE_NAME}/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`;

    const playRes = await fetch(verifyUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!playRes.ok) {
      const detail = await playRes.text();
      console.error("Google Play API rejeitou o token:", playRes.status, detail);
      throw new HttpsError("permission-denied", "Assinatura Google Play não confirmada.");
    }

    const subData = (await playRes.json()) as {
      subscriptionState?: string;
      acknowledgementState?: string;
      lineItems?: Array<{ productId?: string; expiryTime?: string }>;
    };

    const isActive =
      subData.subscriptionState === "SUBSCRIPTION_STATE_ACTIVE" ||
      subData.subscriptionState === "SUBSCRIPTION_STATE_IN_GRACE_PERIOD";

    if (!isActive) {
      throw new HttpsError("failed-precondition", "A assinatura Google Play não está ativa.");
    }

    // Confirma (acknowledge) a assinatura se ainda não foi reconhecida (exigência Play Billing em até 3 dias)
    if (subData.acknowledgementState !== "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED") {
      const ackUrl =
        `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/` +
        `${PLAY_PACKAGE_NAME}/purchases/subscriptions/${encodeURIComponent(sku)}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`;
      await fetch(ackUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      }).catch((err) => console.warn("Aviso ao dar acknowledge na Play Store:", err));
    }

    const uid = request.auth.uid;
    const db = getFirestore();
    await db.doc(`users/${uid}`).set(
      {
        plan: "premium",
        paymentProvider: "google_play",
        playSku: sku,
        playPurchaseToken: purchaseToken,
        playExpiryTime: subData.lineItems?.[0]?.expiryTime || null,
        planActivatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return { plan: "premium", verified: true };
  }
);
