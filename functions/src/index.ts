import { initializeApp } from "firebase-admin/app";
import { setGlobalOptions } from "firebase-functions/v2";

// Define região padrão para todas as Cloud Functions
setGlobalOptions({ region: "southamerica-east1" });

initializeApp();

export { interpretMovie, interpretThinkers } from "./gemini";
export { tmdbSearch } from "./tmdb";
export { omdbSearch } from "./omdb";

// Pagamento — Mercado Pago (Web/Desktop) e Google Play Billing (Android TWA)
export { createCheckout } from "./createCheckout";
export { webhookMercadoPago } from "./webhookMercadoPago";
export { verifyPlan } from "./verifyPlan";
export { verifyPlayPurchase } from "./verifyPlayPurchase";

// Conta e LGPD / Play Store
export { deleteAccount } from "./deleteAccount";

// Painel do Gestor (Admin)
export { getAdminDashboard, adminUpdateUserPlan } from "./adminDashboard";

// Plano 2 — Franquias, Séries (Temporadas/Episódios), Top Músicas por Artista e Captador de Som
export {
  getMovieFranchise,
  getSeriesSeasons,
  getArtistTopTracks,
  recognizeAudio,
} from "./mediaExtras";

// Proxy CORS de imagens para exportação fiel de PDF com pôsteres e cenas
export { imageProxy } from "./imageProxy";

// Curadoria de Filmes & Séries — Vale a Pena?, Match % (1 a 3 filmes) e Semelhantes
export {
  evaluateMovieWorth,
  compareMoviesMatch,
  getSimilarMovies,
} from "./movieAdvisor";
