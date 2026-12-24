import { GoogleGenAI, Type } from "@google/genai";
import { MovieAnalysis, ThinkerPerspective } from "./types";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { fetchFactualGrounding } from "./grounding";

const geminiApiKey = defineSecret("GEMINI_API_KEY");
const tmdbApiKey = defineSecret("TMDB_API_KEY");

export type AnalysisMode = "direto" | "reflexivo" | "profundo";
export type ContentType = "filme" | "serie" | "livro" | "musica";
export interface AnalysisContextOptions {
  mediaCategory?: "movies_series" | "books" | string;
  mediaType?: "movie" | "series" | string;
  searchType?: "book" | "author" | string;
  depthMode?: "quick" | "deep" | string;
  query?: string;
  mainFocus?: "lyrics" | "context" | "emotion" | string;
  chipFocus?: string;
  spoilerMode?: boolean;
  analysisType?: string;
  focusChip?: string;
  userPlan?: string;
  userId?: string;
  stage?: "core" | "full";
}

const MODEL_CANDIDATES = [
  process.env.GEMINI_MODEL || "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-flash-latest",
];

const getModeInstruction = (mode: AnalysisMode) => {
  switch (mode) {
    case "direto":
      return "ESTILO: Direto ao ponto, objetivo e claro. Evite floreios desnecessários.";
    case "reflexivo":
      return "ESTILO: Reflexivo e acessível. Equilibre fatos concretos da obra com sensibilidade e metáforas claras.";
    case "profundo":
    default:
      return "ESTILO: Profundo, culto e envolvente — rico em conexões reais, mas SEMPRE ancorado em fatos concretos da obra.";
  }
};

const CORE_SYSTEM_INSTRUCTION = (
  mode: AnalysisMode,
  type: ContentType,
  options?: AnalysisContextOptions
) => `Você é um crítico cultural e especialista em exegese ${
  options?.mediaCategory === "books" || type === "livro"
    ? "literária"
    : options?.mediaCategory === "music" || type === "musica"
    ? "musical"
    : "cinematográfica"
}.
${getModeInstruction(mode)}

REGRAS ANTI-ENROLAÇÃO (OBRIGATÓRIAS):
1. USE OS FATOS VERIFICADOS fornecidos no prompt (sinopse, elenco, letra real da música ou ficha do livro).
2. PROIBIDO filosofar genericamente ou "encher linguiça" desconectado da obra. Cada análise deve citar cenas concretas, personagens reais, versos reais da letra ou passagens específicas do livro.
3. SE FOR MÚSICA E A LETRA FOR FORNECIDA: cite trechos literais entre aspas e explique o significado real da composição, do refrão e das metáforas daquela letra.
4. SE FOR FILME/SÉRIE: cite cenas-chave, reviravoltas reais, simbolismos visuais e o final explicado com clareza.
5. SE FOR LIVRO: cite o conflito central, estilo do autor, contexto histórico e temas reais da obra.
6. CURIOSIDADES (OBRIGATÓRIO): preencha exatamente 5 itens em "curiosities" com curiosidades reais, interessantes e verificáveis (bastidores, produção, referências ocultas, impacto cultural ou detalhes pouco conhecidos).
7. CONCISÃO INTELIGENTE: escreva parágrafos densos, claros e prazerosos de ler (3 a 5 frases por campo) para responder rápido sem perder profundidade.

CAMPO dashboardMeta:
Preencha sempre: tagline, posterCaption, ageRating, releaseDate, centralConcept, imdbScore, rottenTomatoes, audienceScore, budget, boxOffice, criticalConsensus, themeTags (4-6 tags curtas) e actTitles (títulos curtos para cada cena de spoilers.keyScenes).

Saída: JSON rigoroso em português do Brasil (pt-BR).`;

const THINKERS_SYSTEM_INSTRUCTION = (type: ContentType) => `Você é o conselho de 10 grandes pensadores do aplicativo Decifra Da Vinci analisando uma obra (${type}).

RETORNE EXATAMENTE ESTES 10 PENSADORES NESTA ORDEM:
1. Paulo de Tarso
2. Salomão
3. Fiódor Dostoiévski
4. Sigmund Freud
5. Nicolau Maquiavel
6. Sócrates
7. Carl Gustav Jung
8. Friedrich Nietzsche
9. Jean-Paul Sartre
10. Viktor Frankl

REGRAS OBRIGATÓRIAS:
- Voz em 1ª pessoa ("Eu"): cada pensador fala diretamente ao leitor.
- PROIBIDO texto genérico: cada pensador DEVE mencionar elementos concretos da obra (personagens, cenas, versos reais da letra ou conflitos do livro).
- Seja objetivo e impactante (3 a 4 frases por campo: intro, interpretation, meaning, application) para gerar rápido com qualidade máxima.
- impactPhrase: um VERSÍCULO BÍBLICO real (para Paulo e Salomão) ou CITAÇÃO autêntica (para os demais) conectada diretamente à obra.
- source: referência da obra ou versículo citado.

Saída: JSON rigoroso em pt-BR.`;

const CORE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    info: {
      type: Type.OBJECT,
      properties: {
        originalTitle: { type: Type.STRING },
        year: { type: Type.INTEGER },
        director: { type: Type.STRING },
        genre: { type: Type.STRING },
        duration: { type: Type.STRING },
        country: { type: Type.STRING },
        whereToWatch: { type: Type.STRING },
        synopsis: { type: Type.STRING },
      },
      required: [
        "originalTitle",
        "year",
        "director",
        "genre",
        "duration",
        "country",
        "whereToWatch",
        "synopsis",
      ],
    },
    ratings: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          criterion: { type: Type.STRING },
          score: { type: Type.NUMBER },
          explanation: { type: Type.STRING },
        },
        required: ["criterion", "score", "explanation"],
      },
    },
    characters: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          dramaticFunction: { type: Type.STRING },
          description: { type: Type.STRING },
        },
        required: ["name", "dramaticFunction", "description"],
      },
    },
    whyWatch: { type: Type.STRING },
    hiddenElements: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    curiosities: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
        },
        required: ["title", "detail"],
      },
    },
    symbols: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          occurrence: { type: Type.STRING },
          representation: { type: Type.STRING },
          reflection: { type: Type.STRING },
        },
        required: ["name", "occurrence", "representation", "reflection"],
      },
    },
    characterConflicts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          centralDesire: { type: Type.STRING },
          hiddenFear: { type: Type.STRING },
          internalContradiction: { type: Type.STRING },
          symbolicRole: { type: Type.STRING },
        },
        required: ["name", "centralDesire", "hiddenFear", "internalContradiction", "symbolicRole"],
      },
    },
    exegesis: {
      type: Type.OBJECT,
      properties: {
        authorIntention: { type: Type.STRING },
        nuances: { type: Type.ARRAY, items: { type: Type.STRING } },
        centralThesis: { type: Type.STRING },
      },
      required: ["authorIntention", "nuances", "centralThesis"],
    },
    lessons: {
      type: Type.OBJECT,
      properties: {
        human: { type: Type.ARRAY, items: { type: Type.STRING } },
        existential: { type: Type.ARRAY, items: { type: Type.STRING } },
        reflectionQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ["human", "existential", "reflectionQuestions"],
    },
    alternativeReadings: {
      type: Type.OBJECT,
      properties: {
        psychological: { type: Type.STRING },
        philosophical: { type: Type.STRING },
        spiritual: { type: Type.STRING },
      },
      required: ["psychological", "philosophical", "spiritual"],
    },
    spoilers: {
      type: Type.OBJECT,
      properties: {
        keyScenes: { type: Type.ARRAY, items: { type: Type.STRING } },
        twists: { type: Type.STRING },
        finalExplained: { type: Type.STRING },
        postEndingSymbols: { type: Type.STRING },
      },
      required: ["keyScenes", "twists", "finalExplained", "postEndingSymbols"],
    },
    deepEssay: { type: Type.STRING },
    similarMovies: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          reason: { type: Type.STRING },
          category: { type: Type.STRING },
        },
        required: ["title", "reason", "category"],
      },
    },
    realLifeStory: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        description: { type: Type.STRING },
        connection: { type: Type.STRING },
      },
      required: ["title", "description", "connection"],
    },
    synthesis: {
      type: Type.OBJECT,
      properties: {
        centralThesis: { type: Type.STRING },
        arguments: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              paragraph: { type: Type.STRING },
              connection: { type: Type.STRING },
            },
            required: ["title", "paragraph", "connection"],
          },
        },
        conclusion: { type: Type.STRING },
      },
      required: ["centralThesis", "arguments", "conclusion"],
    },
    dashboardMeta: {
      type: Type.OBJECT,
      properties: {
        tagline: { type: Type.STRING },
        posterCaption: { type: Type.STRING },
        ageRating: { type: Type.STRING },
        releaseDate: { type: Type.STRING },
        centralConcept: { type: Type.STRING },
        imdbScore: { type: Type.STRING },
        imdbVotes: { type: Type.STRING },
        rottenTomatoes: { type: Type.STRING },
        audienceScore: { type: Type.STRING },
        budget: { type: Type.STRING },
        boxOffice: { type: Type.STRING },
        criticalConsensus: { type: Type.STRING },
        themeTags: { type: Type.ARRAY, items: { type: Type.STRING } },
        actTitles: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
    },
  },
  required: [
    "info",
    "ratings",
    "characters",
    "whyWatch",
    "hiddenElements",
    "curiosities",
    "symbols",
    "characterConflicts",
    "exegesis",
    "lessons",
    "alternativeReadings",
    "spoilers",
    "deepEssay",
    "similarMovies",
    "realLifeStory",
    "synthesis",
  ],
};

const PERSPECTIVES_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    perspectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          subtitle: { type: Type.STRING },
          intro: { type: Type.STRING },
          interpretation: { type: Type.STRING },
          meaning: { type: Type.STRING },
          application: { type: Type.STRING },
          impactPhrase: { type: Type.STRING },
          source: { type: Type.STRING },
        },
        required: [
          "name",
          "subtitle",
          "intro",
          "interpretation",
          "meaning",
          "application",
          "impactPhrase",
          "source",
        ],
      },
    },
  },
  required: ["perspectives"],
};

const DAILY_FREE_LIMIT = 3;

const buildCacheKey = (movieName: string, type: string, mode: string) => {
  const normalized = movieName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `v2_${normalized}_${type}_${mode}`.slice(0, 120);
};

async function generateStructuredJson(
  ai: GoogleGenAI,
  prompt: string,
  systemInstruction: string,
  responseSchema: any
): Promise<any> {
  let lastError: unknown = null;
  for (const modelName of MODEL_CANDIDATES) {
    try {
      const config: Record<string, any> = {
        responseMimeType: "application/json",
        responseSchema,
        systemInstruction,
      };
      // Desativa thinking oculto no 2.5-flash para cortar ~40-50% da latência em JSON estruturado
      if (modelName.includes("2.5")) {
        config.thinkingConfig = { thinkingBudget: 0 };
      }

      const result = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config,
      });

      const text = result.text;
      if (!text) {
        throw new Error(`Resposta vazia do modelo ${modelName}`);
      }
      return JSON.parse(text);
    } catch (err) {
      lastError = err;
      console.error(`Erro com o modelo ${modelName}:`, err);
    }
  }
  throw lastError;
}

/**
 * ETAPA 1 (Rápida ~6-10s): Grounding Factual + Análise Principal + 5 Curiosidades Verificadas.
 * As 10 Visões dos Pensadores são carregadas em paralelo via `interpretThinkers` (ou já retornam se em cache).
 */
export const interpretMovie = onCall(
  {
    secrets: [geminiApiKey, tmdbApiKey],
    timeoutSeconds: 300,
    region: "southamerica-east1",
    memory: "1GiB",
  },
  async (request): Promise<MovieAnalysis> => {
    const { movieName, mode = "profundo", type = "filme", options } = request.data;
    if (!movieName) {
      throw new HttpsError("invalid-argument", "movieName is required");
    }

    const db = getFirestore();
    const uid = request.auth?.uid;
    const todayKey = new Date().toISOString().slice(0, 10);

    // 1. Verificar cota no servidor para usuários autenticados não-premium
    if (uid) {
      const userSnap = await db.doc(`users/${uid}`).get();
      const userData = userSnap.data() as
        | { plan?: string; usageDate?: string; usageDaily?: number }
        | undefined;
      if (userData?.plan !== "premium") {
        const currentCount = userData?.usageDate === todayKey ? (userData?.usageDaily ?? 0) : 0;
        if (currentCount >= DAILY_FREE_LIMIT) {
          throw new HttpsError(
            "resource-exhausted",
            "Limite diário gratuito atingido. Assine o Decifra Premium para continuar."
          );
        }
      }
    }

    // 2. Verificar cache compartilhado (v2 já tem curiosities + grounding)
    const cacheKey = buildCacheKey(String(movieName), String(type), String(mode));
    try {
      const cachedSnap = await db.doc(`analyses_cache/${cacheKey}`).get();
      if (cachedSnap.exists) {
        const cachedData = cachedSnap.data() as { analysis?: MovieAnalysis } | undefined;
        if (cachedData?.analysis) {
          await Promise.allSettled([
            db.collection("search_logs").add({
              uid: uid || null,
              query: String(movieName),
              type: String(type),
              mode: String(mode),
              fromCache: true,
              createdAt: Timestamp.now(),
            }),
            ...(uid
              ? [
                  db.doc(`users/${uid}`).set(
                    {
                      totalSearches: FieldValue.increment(1),
                      lastSearchQuery: String(movieName),
                      lastSearchAt: Timestamp.now(),
                      lastActiveAt: Timestamp.now(),
                    },
                    { merge: true }
                  ),
                ]
              : []),
          ]);
          return cachedData.analysis;
        }
      }
    } catch (cacheReadErr) {
      console.warn("Falha ao ler analyses_cache:", cacheReadErr);
    }

    try {
      console.time("GeminiCoreAnalysis");
      // 3. Grounding Factual (TMDB / Deezer+LRCLIB / Open Library)
      const grounding = await fetchFactualGrounding(
        String(movieName),
        String(type),
        tmdbApiKey.value()
      );

      const apiKey = geminiApiKey.value();
      const ai = new GoogleGenAI({ apiKey });

      const promptParts = [
        `Analise a obra: "${movieName}". Categoria: ${type}. Foco: ${options?.analysisType || "Geral"}. Modo: ${mode}.`,
      ];
      if (grounding.found && grounding.contextText) {
        promptParts.push(`\n${grounding.contextText}`);
      }

      const coreResponse = await generateStructuredJson(
        ai,
        promptParts.join("\n"),
        CORE_SYSTEM_INSTRUCTION(mode as AnalysisMode, type as ContentType, options),
        CORE_RESPONSE_SCHEMA
      );

      console.timeEnd("GeminiCoreAnalysis");

      const analysis: MovieAnalysis = {
        ...coreResponse,
        perspectives: [],
        ...(grounding.lyrics ? { lyrics: grounding.lyrics } : {}),
        groundingSource: grounding.source,
      };

      // 4. Salvar no cache compartilhado, registrar telemetria e atualizar cota
      await Promise.allSettled([
        db.doc(`analyses_cache/${cacheKey}`).set(
          {
            movieName: String(movieName),
            type: String(type),
            mode: String(mode),
            groundingContext: grounding.contextText || "",
            analysis,
            updatedAt: Timestamp.now(),
          },
          { merge: true }
        ),
        db.collection("search_logs").add({
          uid: uid || null,
          query: String(movieName),
          type: String(type),
          mode: String(mode),
          fromCache: false,
          groundingSource: grounding.source,
          createdAt: Timestamp.now(),
        }),
        ...(uid
          ? [
              db.runTransaction(async (tx) => {
                const ref = db.doc(`users/${uid}`);
                const snap = await tx.get(ref);
                const data = snap.data() as
                  | { usageDate?: string; usageDaily?: number; totalSearches?: number }
                  | undefined;
                const nextCount = data?.usageDate === todayKey ? (data?.usageDaily ?? 0) + 1 : 1;
                const nextTotal = (data?.totalSearches ?? 0) + 1;
                tx.set(
                  ref,
                  {
                    usageDate: todayKey,
                    usageDaily: nextCount,
                    totalSearches: nextTotal,
                    lastSearchQuery: String(movieName),
                    lastSearchAt: Timestamp.now(),
                    lastActiveAt: Timestamp.now(),
                  },
                  { merge: true }
                );
              }),
            ]
          : []),
      ]);

      return analysis;
    } catch (error) {
      console.error("Erro no processamento Gemini (Core):", error);
      throw new HttpsError("internal", "Erro ao processar análise exegética.");
    }
  }
);

/**
 * ETAPA 2 (Sob demanda / em segundo plano ~6-10s): gera as 10 Visões dos Pensadores
 * ancoradas na obra real e atualiza o cache compartilhado sem descontar cota extra.
 */
export const interpretThinkers = onCall(
  {
    secrets: [geminiApiKey],
    timeoutSeconds: 240,
    region: "southamerica-east1",
    memory: "1GiB",
  },
  async (request): Promise<{ perspectives: ThinkerPerspective[] }> => {
    const { movieName, mode = "profundo", type = "filme", synopsis } = request.data || {};
    if (!movieName) {
      throw new HttpsError("invalid-argument", "movieName is required");
    }

    const db = getFirestore();
    const cacheKey = buildCacheKey(String(movieName), String(type), String(mode));
    let groundingContext = "";

    try {
      const cachedSnap = await db.doc(`analyses_cache/${cacheKey}`).get();
      if (cachedSnap.exists) {
        const cachedData = cachedSnap.data() as {
          analysis?: MovieAnalysis;
          groundingContext?: string;
        };
        if (cachedData?.analysis?.perspectives && cachedData.analysis.perspectives.length >= 10) {
          return { perspectives: cachedData.analysis.perspectives };
        }
        groundingContext = cachedData?.groundingContext || "";
      }
    } catch {
      // Segue para geração
    }

    try {
      const apiKey = geminiApiKey.value();
      const ai = new GoogleGenAI({ apiKey });

      const promptParts = [`Obra: "${movieName}" (${type}).`];
      if (synopsis) promptParts.push(`Sinopse/Resumo: ${String(synopsis).slice(0, 1200)}`);
      if (groundingContext) promptParts.push(`\n${groundingContext.slice(0, 3000)}`);

      const result = await generateStructuredJson(
        ai,
        promptParts.join("\n"),
        THINKERS_SYSTEM_INSTRUCTION(type as ContentType),
        PERSPECTIVES_RESPONSE_SCHEMA
      );

      const perspectives: ThinkerPerspective[] = Array.isArray(result?.perspectives)
        ? result.perspectives
        : [];

      if (perspectives.length > 0) {
        await db
          .doc(`analyses_cache/${cacheKey}`)
          .set({ analysis: { perspectives }, updatedAt: Timestamp.now() }, { merge: true })
          .catch(() => {});
      }

      return { perspectives };
    } catch (error) {
      console.error("Erro ao gerar Visões dos Pensadores:", error);
      throw new HttpsError("internal", "Erro ao carregar visões dos pensadores.");
    }
  }
);
