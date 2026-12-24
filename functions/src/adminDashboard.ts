import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";

const DEFAULT_ADMIN_EMAILS = ["fernando.daraujo10@gmail.com", "fertaisetech@gmail.com"];

function getAdminEmails(): Set<string> {
  const extra = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set([...DEFAULT_ADMIN_EMAILS, ...extra]);
}

function assertAdmin(request: { auth?: { uid: string; token?: { email?: string } } }) {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Faça login para acessar o Painel do Gestor.");
  }
  const email = (request.auth.token?.email || "").trim().toLowerCase();
  if (!email || !getAdminEmails().has(email)) {
    throw new HttpsError("permission-denied", "Acesso restrito ao gestor do aplicativo.");
  }
  return email;
}

type AdminPeriod = "7d" | "30d" | "90d" | "180d" | "365d" | "all";

const PERIOD_DAYS: Record<Exclude<AdminPeriod, "all">, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "180d": 180,
  "365d": 365,
};

function toMillis(val: unknown): number | null {
  if (!val) return null;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === "object" && val !== null && "toMillis" in val && typeof (val as { toMillis: () => number }).toMillis === "function") {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === "string") {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof val === "number") return val;
  return null;
}

/**
 * Retorna métricas completas do aplicativo e lista de usuários para o gestor.
 */
export const getAdminDashboard = onCall(
  {
    region: "southamerica-east1",
    memory: "512MiB",
  },
  async (request) => {
    assertAdmin(request);

    const rawPeriod = String((request.data as { period?: string } | undefined)?.period || "30d");
    const period: AdminPeriod = (["7d", "30d", "90d", "180d", "365d", "all"] as const).includes(
      rawPeriod as AdminPeriod
    )
      ? (rawPeriod as AdminPeriod)
      : "30d";

    const nowMs = Date.now();
    const cutoffMs = period === "all" ? 0 : nowMs - PERIOD_DAYS[period] * 24 * 60 * 60 * 1000;

    const db = getFirestore();
    const auth = getAuth();

    // 1. Carregar usuários do Auth, documentos de users/{uid} e logs de pesquisas
    const [authList, userDocsSnap, searchLogsSnap] = await Promise.all([
      auth.listUsers(1000),
      db.collection("users").get(),
      cutoffMs > 0
        ? db
            .collection("search_logs")
            .where("createdAt", ">=", Timestamp.fromMillis(cutoffMs))
            .orderBy("createdAt", "desc")
            .limit(2000)
            .get()
        : db.collection("search_logs").orderBy("createdAt", "desc").limit(2000).get(),
    ]);

    const firestoreUsers = new Map<string, Record<string, any>>();
    for (const docSnap of userDocsSnap.docs) {
      firestoreUsers.set(docSnap.id, docSnap.data());
    }

    // 2. Agregar pesquisas do período
    const searchesByUser = new Map<string, number>();
    const topQueriesMap = new Map<string, { query: string; type: string; count: number }>();
    const categoryCounts: Record<string, number> = {
      filme: 0,
      serie: 0,
      livro: 0,
      musica: 0,
    };

    for (const logDoc of searchLogsSnap.docs) {
      const log = logDoc.data() as {
        uid?: string;
        query?: string;
        type?: string;
      };
      if (log.uid) {
        searchesByUser.set(log.uid, (searchesByUser.get(log.uid) || 0) + 1);
      }
      const typeKey = (log.type || "filme").toLowerCase();
      if (typeKey in categoryCounts) {
        categoryCounts[typeKey] += 1;
      }
      const q = (log.query || "").trim();
      if (q) {
        const key = q.toLowerCase();
        const prev = topQueriesMap.get(key);
        if (prev) {
          prev.count += 1;
        } else {
          topQueriesMap.set(key, { query: q, type: typeKey, count: 1 });
        }
      }
    }

    // 3. Mesclar usuários Auth + Firestore
    const allUids = new Set<string>([
      ...authList.users.map((u) => u.uid),
      ...Array.from(firestoreUsers.keys()),
    ]);
    const authByUid = new Map(authList.users.map((u) => [u.uid, u]));

    const users = Array.from(allUids).map((uid) => {
      const authUser = authByUid.get(uid);
      const fs = firestoreUsers.get(uid) || {};

      const createdAtMs =
        toMillis(fs.createdAt) ??
        (authUser?.metadata.creationTime ? Date.parse(authUser.metadata.creationTime) : null);
      const lastActiveAtMs =
        toMillis(fs.lastActiveAt) ??
        toMillis(fs.lastSearchAt) ??
        (authUser?.metadata.lastSignInTime ? Date.parse(authUser.metadata.lastSignInTime) : null) ??
        createdAtMs;

      const fullName =
        [fs.firstName, fs.lastName].filter(Boolean).join(" ").trim() ||
        fs.displayName ||
        authUser?.displayName ||
        "";

      const whatsapp = String(fs.whatsapp || "").replace(/\D/g, "");
      const photoURL = fs.photoURL || authUser?.photoURL || "";
      const plan = fs.plan === "premium" ? "premium" : "free";
      const totalSearches = Number(fs.totalSearches ?? fs.usageDaily ?? 0);
      const searchesInPeriod = searchesByUser.get(uid) || 0;

      return {
        uid,
        firstName: fs.firstName || "",
        lastName: fs.lastName || "",
        displayName: fullName || "Sem nome",
        email: fs.email || authUser?.email || "",
        whatsapp,
        whatsappOptIn: Boolean(fs.whatsappOptIn),
        photoURL,
        plan,
        paymentProvider: fs.paymentProvider || null,
        voucherNote: fs.voucherNote || null,
        totalSearches,
        searchesInPeriod,
        lastSearchQuery: fs.lastSearchQuery || "",
        profileCompleted: Boolean(fs.firstName && fs.lastName && whatsapp.length >= 10 && photoURL),
        createdAt: createdAtMs ? new Date(createdAtMs).toISOString() : null,
        lastActiveAt: lastActiveAtMs ? new Date(lastActiveAtMs).toISOString() : null,
        createdAtMs: createdAtMs || 0,
        lastActiveAtMs: lastActiveAtMs || 0,
      };
    });

    // Ordenar por atividade mais recente
    users.sort((a, b) => (b.lastActiveAtMs || b.createdAtMs) - (a.lastActiveAtMs || a.createdAtMs));

    const newUsersInPeriod = users.filter((u) => cutoffMs === 0 || u.createdAtMs >= cutoffMs).length;
    const activeUsersInPeriod = users.filter((u) => cutoffMs === 0 || u.lastActiveAtMs >= cutoffMs).length;
    const premiumUsers = users.filter((u) => u.plan === "premium").length;
    const usersWithWhatsapp = users.filter((u) => u.whatsapp.length >= 10).length;
    const completeProfiles = users.filter((u) => u.profileCompleted).length;
    const totalSearchesAllTime = users.reduce((acc, u) => acc + u.totalSearches, 0);

    const topQueries = Array.from(topQueriesMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      period,
      generatedAt: new Date(nowMs).toISOString(),
      summary: {
        totalUsers: users.length,
        newUsersInPeriod,
        activeUsersInPeriod,
        premiumUsers,
        freeUsers: users.length - premiumUsers,
        usersWithWhatsapp,
        completeProfiles,
        searchesInPeriod: searchLogsSnap.size,
        totalSearchesAllTime: Math.max(totalSearchesAllTime, searchLogsSnap.size),
      },
      categoryCounts,
      topQueries,
      users: users.map(({ createdAtMs: _c, lastActiveAtMs: _l, ...rest }) => rest),
    };
  }
);

/**
 * Permite ao gestor conceder/revogar plano Premium (voucher/cortesia) para um usuário.
 */
export const adminUpdateUserPlan = onCall(
  {
    region: "southamerica-east1",
  },
  async (request) => {
    const adminEmail = assertAdmin(request);
    const { targetUid, plan, voucherNote } = (request.data || {}) as {
      targetUid?: string;
      plan?: "free" | "premium";
      voucherNote?: string;
    };

    if (!targetUid || (plan !== "free" && plan !== "premium")) {
      throw new HttpsError("invalid-argument", "Informe targetUid e plan ('free' ou 'premium').");
    }

    const db = getFirestore();
    await db.doc(`users/${targetUid}`).set(
      {
        plan,
        paymentProvider: plan === "premium" ? "admin_voucher" : null,
        voucherNote: plan === "premium" ? (voucherNote || `Cortesia liberada por ${adminEmail}`).slice(0, 160) : null,
        planActivatedAt: plan === "premium" ? FieldValue.serverTimestamp() : null,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return { updated: true, targetUid, plan };
  }
);
