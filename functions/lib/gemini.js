"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.interpretThinkers = exports.interpretMovie = void 0;
const genai_1 = require("@google/genai");
const https_1 = require("firebase-functions/v2/https");
const params_1 = require("firebase-functions/params");
const firestore_1 = require("firebase-admin/firestore");
const grounding_1 = require("./grounding");
const geminiApiKey = (0, params_1.defineSecret)("GEMINI_API_KEY");
const tmdbApiKey = (0, params_1.defineSecret)("TMDB_API_KEY");
const MODEL_CANDIDATES = [
    process.env.GEMINI_MODEL || "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-flash-latest",
];
const getModeInstruction = (mode) => {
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
const CORE_SYSTEM_INSTRUCTION = (mode, type, options) => `Você é um crítico cultural e especialista em exegese ${options?.mediaCategory === "books" || type === "livro"
    ? "literária"
    : options?.mediaCategory === "music" || type === "musica"
        ? "musical"
        : "cinematográfica"}.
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
const THINKERS_SYSTEM_INSTRUCTION = (type) => `Você é o conselho de 10 grandes pensadores do aplicativo Decifra Da Vinci analisando uma obra (${type}).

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
    type: genai_1.Type.OBJECT,
    properties: {
        info: {
            type: genai_1.Type.OBJECT,
            properties: {
                originalTitle: { type: genai_1.Type.STRING },
                year: { type: genai_1.Type.INTEGER },
                director: { type: genai_1.Type.STRING },
                genre: { type: genai_1.Type.STRING },
                duration: { type: genai_1.Type.STRING },
                country: { type: genai_1.Type.STRING },
                whereToWatch: { type: genai_1.Type.STRING },
                synopsis: { type: genai_1.Type.STRING },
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
            type: genai_1.Type.ARRAY,
            items: {
                type: genai_1.Type.OBJECT,
                properties: {
                    criterion: { type: genai_1.Type.STRING },
                    score: { type: genai_1.Type.NUMBER },
                    explanation: { type: genai_1.Type.STRING },
                },
                required: ["criterion", "score", "explanation"],
            },
        },
        characters: {
            type: genai_1.Type.ARRAY,
            items: {
                type: genai_1.Type.OBJECT,
                properties: {
                    name: { type: genai_1.Type.STRING },
                    dramaticFunction: { type: genai_1.Type.STRING },
                    description: { type: genai_1.Type.STRING },
                },
                required: ["name", "dramaticFunction", "description"],
            },
        },
        whyWatch: { type: genai_1.Type.STRING },
        hiddenElements: {
            type: genai_1.Type.ARRAY,
            items: { type: genai_1.Type.STRING },
        },
        curiosities: {
            type: genai_1.Type.ARRAY,
            items: {
                type: genai_1.Type.OBJECT,
                properties: {
                    title: { type: genai_1.Type.STRING },
                    detail: { type: genai_1.Type.STRING },
                },
                required: ["title", "detail"],
            },
        },
        symbols: {
            type: genai_1.Type.ARRAY,
            items: {
                type: genai_1.Type.OBJECT,
                properties: {
                    name: { type: genai_1.Type.STRING },
                    occurrence: { type: genai_1.Type.STRING },
                    representation: { type: genai_1.Type.STRING },
                    reflection: { type: genai_1.Type.STRING },
                },
                required: ["name", "occurrence", "representation", "reflection"],
            },
        },
        characterConflicts: {
            type: genai_1.Type.ARRAY,
            items: {
                type: genai_1.Type.OBJECT,
                properties: {
                    name: { type: genai_1.Type.STRING },
                    centralDesire: { type: genai_1.Type.STRING },
                    hiddenFear: { type: genai_1.Type.STRING },
                    internalContradiction: { type: genai_1.Type.STRING },
                    symbolicRole: { type: genai_1.Type.STRING },
                },
                required: ["name", "centralDesire", "hiddenFear", "internalContradiction", "symbolicRole"],
            },
        },
        exegesis: {
            type: genai_1.Type.OBJECT,
            properties: {
                authorIntention: { type: genai_1.Type.STRING },
                nuances: { type: genai_1.Type.ARRAY, items: { type: genai_1.Type.STRING } },
                centralThesis: { type: genai_1.Type.STRING },
            },
            required: ["authorIntention", "nuances", "centralThesis"],
        },
        lessons: {
            type: genai_1.Type.OBJECT,
            properties: {
                human: { type: genai_1.Type.ARRAY, items: { type: genai_1.Type.STRING } },
                existential: { type: genai_1.Type.ARRAY, items: { type: genai_1.Type.STRING } },
                reflectionQuestions: { type: genai_1.Type.ARRAY, items: { type: genai_1.Type.STRING } },
            },
            required: ["human", "existential", "reflectionQuestions"],
        },
        alternativeReadings: {
            type: genai_1.Type.OBJECT,
            properties: {
                psychological: { type: genai_1.Type.STRING },
                philosophical: { type: genai_1.Type.STRING },
                spiritual: { type: genai_1.Type.STRING },
            },
            required: ["psychological", "philosophical", "spiritual"],
        },
        spoilers: {
            type: genai_1.Type.OBJECT,
            properties: {
                keyScenes: { type: genai_1.Type.ARRAY, items: { type: genai_1.Type.STRING } },
                twists: { type: genai_1.Type.STRING },
                finalExplained: { type: genai_1.Type.STRING },
                postEndingSymbols: { type: genai_1.Type.STRING },
            },
            required: ["keyScenes", "twists", "finalExplained", "postEndingSymbols"],
        },
        deepEssay: { type: genai_1.Type.STRING },
        similarMovies: {
            type: genai_1.Type.ARRAY,
            items: {
                type: genai_1.Type.OBJECT,
                properties: {
                    title: { type: genai_1.Type.STRING },
                    reason: { type: genai_1.Type.STRING },
                    category: { type: genai_1.Type.STRING },
                },
                required: ["title", "reason", "category"],
            },
        },
        realLifeStory: {
            type: genai_1.Type.OBJECT,
            properties: {
                title: { type: genai_1.Type.STRING },
                description: { type: genai_1.Type.STRING },
                connection: { type: genai_1.Type.STRING },
            },
            required: ["title", "description", "connection"],
        },
        synthesis: {
            type: genai_1.Type.OBJECT,
            properties: {
                centralThesis: { type: genai_1.Type.STRING },
                arguments: {
                    type: genai_1.Type.ARRAY,
                    items: {
                        type: genai_1.Type.OBJECT,
                        properties: {
                            title: { type: genai_1.Type.STRING },
                            paragraph: { type: genai_1.Type.STRING },
                            connection: { type: genai_1.Type.STRING },
                        },
                        required: ["title", "paragraph", "connection"],
                    },
                },
                conclusion: { type: genai_1.Type.STRING },
            },
            required: ["centralThesis", "arguments", "conclusion"],
        },
        dashboardMeta: {
            type: genai_1.Type.OBJECT,
            properties: {
                tagline: { type: genai_1.Type.STRING },
                posterCaption: { type: genai_1.Type.STRING },
                ageRating: { type: genai_1.Type.STRING },
                releaseDate: { type: genai_1.Type.STRING },
                centralConcept: { type: genai_1.Type.STRING },
                imdbScore: { type: genai_1.Type.STRING },
                imdbVotes: { type: genai_1.Type.STRING },
                rottenTomatoes: { type: genai_1.Type.STRING },
                audienceScore: { type: genai_1.Type.STRING },
                budget: { type: genai_1.Type.STRING },
                boxOffice: { type: genai_1.Type.STRING },
                criticalConsensus: { type: genai_1.Type.STRING },
                themeTags: { type: genai_1.Type.ARRAY, items: { type: genai_1.Type.STRING } },
                actTitles: { type: genai_1.Type.ARRAY, items: { type: genai_1.Type.STRING } },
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
    type: genai_1.Type.OBJECT,
    properties: {
        perspectives: {
            type: genai_1.Type.ARRAY,
            items: {
                type: genai_1.Type.OBJECT,
                properties: {
                    name: { type: genai_1.Type.STRING },
                    subtitle: { type: genai_1.Type.STRING },
                    intro: { type: genai_1.Type.STRING },
                    interpretation: { type: genai_1.Type.STRING },
                    meaning: { type: genai_1.Type.STRING },
                    application: { type: genai_1.Type.STRING },
                    impactPhrase: { type: genai_1.Type.STRING },
                    source: { type: genai_1.Type.STRING },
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
const buildCacheKey = (movieName, type, mode) => {
    const normalized = movieName
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
    return `v2_${normalized}_${type}_${mode}`.slice(0, 120);
};
async function generateStructuredJson(ai, prompt, systemInstruction, responseSchema) {
    let lastError = null;
    for (const modelName of MODEL_CANDIDATES) {
        try {
            const config = {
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
        }
        catch (err) {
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
exports.interpretMovie = (0, https_1.onCall)({
    secrets: [geminiApiKey, tmdbApiKey],
    timeoutSeconds: 300,
    region: "southamerica-east1",
    memory: "1GiB",
}, async (request) => {
    const { movieName, mode = "profundo", type = "filme", options } = request.data;
    if (!movieName) {
        throw new https_1.HttpsError("invalid-argument", "movieName is required");
    }
    const db = (0, firestore_1.getFirestore)();
    const uid = request.auth?.uid;
    const todayKey = new Date().toISOString().slice(0, 10);
    // 1. Verificar cota no servidor para usuários autenticados não-premium
    if (uid) {
        const userSnap = await db.doc(`users/${uid}`).get();
        const userData = userSnap.data();
        if (userData?.plan !== "premium") {
            const currentCount = userData?.usageDate === todayKey ? (userData?.usageDaily ?? 0) : 0;
            if (currentCount >= DAILY_FREE_LIMIT) {
                throw new https_1.HttpsError("resource-exhausted", "Limite diário gratuito atingido. Assine o Decifra Premium para continuar.");
            }
        }
    }
    // 2. Verificar cache compartilhado (v2 já tem curiosities + grounding)
    const cacheKey = buildCacheKey(String(movieName), String(type), String(mode));
    try {
        const cachedSnap = await db.doc(`analyses_cache/${cacheKey}`).get();
        if (cachedSnap.exists) {
            const cachedData = cachedSnap.data();
            if (cachedData?.analysis) {
                await Promise.allSettled([
                    db.collection("search_logs").add({
                        uid: uid || null,
                        query: String(movieName),
                        type: String(type),
                        mode: String(mode),
                        fromCache: true,
                        createdAt: firestore_1.Timestamp.now(),
                    }),
                    ...(uid
                        ? [
                            db.doc(`users/${uid}`).set({
                                totalSearches: firestore_1.FieldValue.increment(1),
                                lastSearchQuery: String(movieName),
                                lastSearchAt: firestore_1.Timestamp.now(),
                                lastActiveAt: firestore_1.Timestamp.now(),
                            }, { merge: true }),
                        ]
                        : []),
                ]);
                return cachedData.analysis;
            }
        }
    }
    catch (cacheReadErr) {
        console.warn("Falha ao ler analyses_cache:", cacheReadErr);
    }
    try {
        console.time("GeminiCoreAnalysis");
        // 3. Grounding Factual (TMDB / Deezer+LRCLIB / Open Library)
        const grounding = await (0, grounding_1.fetchFactualGrounding)(String(movieName), String(type), tmdbApiKey.value());
        const apiKey = geminiApiKey.value();
        const ai = new genai_1.GoogleGenAI({ apiKey });
        const promptParts = [
            `Analise a obra: "${movieName}". Categoria: ${type}. Foco: ${options?.analysisType || "Geral"}. Modo: ${mode}.`,
        ];
        if (grounding.found && grounding.contextText) {
            promptParts.push(`\n${grounding.contextText}`);
        }
        const coreResponse = await generateStructuredJson(ai, promptParts.join("\n"), CORE_SYSTEM_INSTRUCTION(mode, type, options), CORE_RESPONSE_SCHEMA);
        console.timeEnd("GeminiCoreAnalysis");
        const analysis = {
            ...coreResponse,
            perspectives: [],
            ...(grounding.lyrics ? { lyrics: grounding.lyrics } : {}),
            groundingSource: grounding.source,
        };
        // 4. Salvar no cache compartilhado, registrar telemetria e atualizar cota
        await Promise.allSettled([
            db.doc(`analyses_cache/${cacheKey}`).set({
                movieName: String(movieName),
                type: String(type),
                mode: String(mode),
                groundingContext: grounding.contextText || "",
                analysis,
                updatedAt: firestore_1.Timestamp.now(),
            }, { merge: true }),
            db.collection("search_logs").add({
                uid: uid || null,
                query: String(movieName),
                type: String(type),
                mode: String(mode),
                fromCache: false,
                groundingSource: grounding.source,
                createdAt: firestore_1.Timestamp.now(),
            }),
            ...(uid
                ? [
                    db.runTransaction(async (tx) => {
                        const ref = db.doc(`users/${uid}`);
                        const snap = await tx.get(ref);
                        const data = snap.data();
                        const nextCount = data?.usageDate === todayKey ? (data?.usageDaily ?? 0) + 1 : 1;
                        const nextTotal = (data?.totalSearches ?? 0) + 1;
                        tx.set(ref, {
                            usageDate: todayKey,
                            usageDaily: nextCount,
                            totalSearches: nextTotal,
                            lastSearchQuery: String(movieName),
                            lastSearchAt: firestore_1.Timestamp.now(),
                            lastActiveAt: firestore_1.Timestamp.now(),
                        }, { merge: true });
                    }),
                ]
                : []),
        ]);
        return analysis;
    }
    catch (error) {
        console.error("Erro no processamento Gemini (Core):", error);
        throw new https_1.HttpsError("internal", "Erro ao processar análise exegética.");
    }
});
/**
 * ETAPA 2 (Sob demanda / em segundo plano ~6-10s): gera as 10 Visões dos Pensadores
 * ancoradas na obra real e atualiza o cache compartilhado sem descontar cota extra.
 */
exports.interpretThinkers = (0, https_1.onCall)({
    secrets: [geminiApiKey],
    timeoutSeconds: 240,
    region: "southamerica-east1",
    memory: "1GiB",
}, async (request) => {
    const { movieName, mode = "profundo", type = "filme", synopsis } = request.data || {};
    if (!movieName) {
        throw new https_1.HttpsError("invalid-argument", "movieName is required");
    }
    const db = (0, firestore_1.getFirestore)();
    const cacheKey = buildCacheKey(String(movieName), String(type), String(mode));
    let groundingContext = "";
    try {
        const cachedSnap = await db.doc(`analyses_cache/${cacheKey}`).get();
        if (cachedSnap.exists) {
            const cachedData = cachedSnap.data();
            if (cachedData?.analysis?.perspectives && cachedData.analysis.perspectives.length >= 10) {
                return { perspectives: cachedData.analysis.perspectives };
            }
            groundingContext = cachedData?.groundingContext || "";
        }
    }
    catch {
        // Segue para geração
    }
    try {
        const apiKey = geminiApiKey.value();
        const ai = new genai_1.GoogleGenAI({ apiKey });
        const promptParts = [`Obra: "${movieName}" (${type}).`];
        if (synopsis)
            promptParts.push(`Sinopse/Resumo: ${String(synopsis).slice(0, 1200)}`);
        if (groundingContext)
            promptParts.push(`\n${groundingContext.slice(0, 3000)}`);
        const result = await generateStructuredJson(ai, promptParts.join("\n"), THINKERS_SYSTEM_INSTRUCTION(type), PERSPECTIVES_RESPONSE_SCHEMA);
        const perspectives = Array.isArray(result?.perspectives)
            ? result.perspectives
            : [];
        if (perspectives.length > 0) {
            await db
                .doc(`analyses_cache/${cacheKey}`)
                .set({ analysis: { perspectives }, updatedAt: firestore_1.Timestamp.now() }, { merge: true })
                .catch(() => { });
        }
        return { perspectives };
    }
    catch (error) {
        console.error("Erro ao gerar Visões dos Pensadores:", error);
        throw new https_1.HttpsError("internal", "Erro ao carregar visões dos pensadores.");
    }
});
//# sourceMappingURL=gemini.js.map