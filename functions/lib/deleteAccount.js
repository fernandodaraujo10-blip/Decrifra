"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteAccount = void 0;
const https_1 = require("firebase-functions/v2/https");
const firestore_1 = require("firebase-admin/firestore");
const auth_1 = require("firebase-admin/auth");
/**
 * Exclui definitivamente os dados do usuário no Firestore e a conta no Firebase Auth.
 * Requisito obrigatório da Google Play Store (Account Deletion Policy).
 */
exports.deleteAccount = (0, https_1.onCall)({
    region: "southamerica-east1",
}, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Usuário não autenticado.");
    }
    const uid = request.auth.uid;
    const db = (0, firestore_1.getFirestore)();
    const auth = (0, auth_1.getAuth)();
    try {
        // Remove o documento do usuário e todas as subcoleções (ex.: history/progress)
        const userRef = db.doc(`users/${uid}`);
        await db.recursiveDelete(userRef);
        // Remove a conta do Firebase Authentication
        await auth.deleteUser(uid);
        return { deleted: true };
    }
    catch (error) {
        console.error("Erro ao excluir conta:", uid, error);
        throw new https_1.HttpsError("internal", "Não foi possível concluir a exclusão da conta. Tente novamente ou contate o suporte.");
    }
});
//# sourceMappingURL=deleteAccount.js.map