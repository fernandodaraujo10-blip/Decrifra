import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";

/**
 * Exclui definitivamente os dados do usuário no Firestore e a conta no Firebase Auth.
 * Requisito obrigatório da Google Play Store (Account Deletion Policy).
 */
export const deleteAccount = onCall(
  {
    region: "southamerica-east1",
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Usuário não autenticado.");
    }

    const uid = request.auth.uid;
    const db = getFirestore();
    const auth = getAuth();

    try {
      // Remove o documento do usuário e todas as subcoleções (ex.: history/progress)
      const userRef = db.doc(`users/${uid}`);
      await db.recursiveDelete(userRef);

      // Remove a conta do Firebase Authentication
      await auth.deleteUser(uid);

      return { deleted: true };
    } catch (error) {
      console.error("Erro ao excluir conta:", uid, error);
      throw new HttpsError(
        "internal",
        "Não foi possível concluir a exclusão da conta. Tente novamente ou contate o suporte."
      );
    }
  }
);
