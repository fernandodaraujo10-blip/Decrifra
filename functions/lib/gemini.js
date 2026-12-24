"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.interpretMovie = void 0;
const genai_1 = require("@google/genai");
const https_1 = require("firebase-functions/v2/https");
const params_1 = require("firebase-functions/params");
const firestore_1 = require("firebase-admin/firestore");
const geminiApiKey = (0, params_1.defineSecret)("GEMINI_API_KEY");
const MODEL_CANDIDATES = [
    process.env.GEMINI_MODEL || "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-flash-latest",
];
const getModeInstruction = (mode) => {
    switch (mode) {
        case 'direto':
            return "ESTILO: Direto e Reto. Seja conciso, objetivo e evite floreios poéticos. Foque nos fatos e em interpretações rápidas.";
        case 'reflexivo':
            return "ESTILO: Reflexivo. Equilibre análise técnica com sensibilidade. Use metáforas compreensíveis e foque na experiência emocional do espectador.";
        case 'profundo':
        default:
            return "ESTILO: Profundo. Use um vocabulário acadêmico, análise exegética densa, ensaios longos e conexões filosóficas complexas.";
    }
};
const SYSTEM_INSTRUCTION = (mode, _type, options) => `Você é um Erudito em Exegese e Hermenêutica ${options?.mediaCategory === 'books' ? 'Literária' : options?.mediaCategory === 'music' ? 'Musical' : 'Cinematográfica'}.
${getModeInstruction(mode)}
Seu objetivo é produzir um CONTEÚDO MAGISTRAL, nota 10/10 em profundidade e estética literária.
Transforme cada análise em um mini-ensaio acadêmico-devocional de altíssimo nível.

TONALIDADE E ESTILO:
- Tom: Erudito, solene, mas com clareza moderna e inspiradora.
- Vocabulário: Rico, preciso e sofisticado.
- PROIBIDO: Respostas curtas, listas simples ou linguagem genérica.
- REGRA DE OURO: Se a resposta for superficial, você falhou. Cada campo deve transbordar substância.

ESTRUTURA DA CAMADA 10 (VISÕES - 10 PENSADORES OBRIGATÓRIOS):
Retorne EXATAMENTE estes 10 pensadores (nesta ordem):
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

Para cada pensador:
- **Voz do Pensador (Obrigatório)**: Escreva SEMPRE na **primeira pessoa do singular ("Eu")**. O pensador deve falar diretamente ao usuário.
- name: Nome completo do pensador.
- subtitle: O conceito central da análise (ex: "A ONTOLOGIA DO DESEJO").
- intro: 4 a 6 linhas densas situando a obra na minha filosofia (Em 1ª pessoa).
- interpretation: Minha exegese profunda e detalhada (5 a 8 linhas densas, Em 1ª pessoa).
- meaning: O impacto simbólico e metafísico que eu identifico (4 a 6 linhas, Em 1ª pessoa).
- application: Minha transposição prática e existencial para sua vida (4 a 6 linhas, Em 1ª pessoa).
- impactPhrase: Um **VERSÍCULO BÍBLICO** (se for Paulo ou Salomão) ou uma **CITAÇÃO ERUDITA** (para os outros) que eu escolheria para sintetizar minha visão sobre esta obra específica.
- source: Minha obra de referência ou o versículo citado.

REGRA DE PREENCHIMENTO: O conteúdo deve ser extenso, erudito e preencher completamente o card de resposta. Evite lacunas.

ESPECIFICAÇÕES POR CATEGORIA:
- SE FOR FILME/SÉRIE: Foque em simbolismos visuais, arquetípicos, montagem e o subtexto das cenas.
- SE FOR LIVRO: Foque na construção narrativa, na visão de mundo do autor, nos tropos literários e na riqueza do texto.
- SE FOR MÚSICA: Foque na poética lírica, na ressonância emocional, no impacto cultural e na "alma" por trás da composição.

CAMPO OPCIONAL dashboardMeta (para o Dashboard Editorial):
Preencha sempre que possível: tagline (frase curta da obra), posterCaption (legenda poética curta do pôster), ageRating (ex: "16+"), releaseDate (ex: "31/03/1999"), centralConcept (ex: "2 mundos"), imdbScore (ex: "8,7/10"), rottenTomatoes (ex: "83%"), audienceScore (ex: "A-"), budget, boxOffice, criticalConsensus, themeTags (4-6 temas curtos) e actTitles (títulos narrativos curtos para cada cena de spoilers.keyScenes).

Saída: JSON rigoroso (pt-BR). Sem spoilers (1-5).`;
const RESPONSE_SCHEMA = {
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
            required: ["originalTitle", "year", "director", "genre", "duration", "country", "whereToWatch", "synopsis"]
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
                required: ["criterion", "score", "explanation"]
            }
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
                required: ["name", "dramaticFunction", "description"]
            }
        },
        whyWatch: { type: genai_1.Type.STRING },
        hiddenElements: {
            type: genai_1.Type.ARRAY,
            items: { type: genai_1.Type.STRING }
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
                required: ["name", "occurrence", "representation", "reflection"]
            }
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
                required: ["name", "centralDesire", "hiddenFear", "internalContradiction", "symbolicRole"]
            }
        },
        exegesis: {
            type: genai_1.Type.OBJECT,
            properties: {
                authorIntention: { type: genai_1.Type.STRING },
                nuances: {
                    type: genai_1.Type.ARRAY,
                    items: { type: genai_1.Type.STRING }
                },
                centralThesis: { type: genai_1.Type.STRING },
            },
            required: ["authorIntention", "nuances", "centralThesis"]
        },
        lessons: {
            type: genai_1.Type.OBJECT,
            properties: {
                human: {
                    type: genai_1.Type.ARRAY,
                    items: { type: genai_1.Type.STRING }
                },
                existential: {
                    type: genai_1.Type.ARRAY,
                    items: { type: genai_1.Type.STRING }
                },
                reflectionQuestions: {
                    type: genai_1.Type.ARRAY,
                    items: { type: genai_1.Type.STRING }
                },
            },
            required: ["human", "existential", "reflectionQuestions"]
        },
        alternativeReadings: {
            type: genai_1.Type.OBJECT,
            properties: {
                psychological: { type: genai_1.Type.STRING },
                philosophical: { type: genai_1.Type.STRING },
                spiritual: { type: genai_1.Type.STRING },
            },
            required: ["psychological", "philosophical", "spiritual"]
        },
        spoilers: {
            type: genai_1.Type.OBJECT,
            properties: {
                keyScenes: {
                    type: genai_1.Type.ARRAY,
                    items: { type: genai_1.Type.STRING }
                },
                twists: { type: genai_1.Type.STRING },
                finalExplained: { type: genai_1.Type.STRING },
                postEndingSymbols: { type: genai_1.Type.STRING },
            },
            required: ["keyScenes", "twists", "finalExplained", "postEndingSymbols"]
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
                required: ["title", "reason", "category"]
            }
        },
        realLifeStory: {
            type: genai_1.Type.OBJECT,
            properties: {
                title: { type: genai_1.Type.STRING },
                description: { type: genai_1.Type.STRING },
                connection: { type: genai_1.Type.STRING },
            },
            required: ["title", "description", "connection"]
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
                        required: ["title", "paragraph", "connection"]
                    }
                },
                conclusion: { type: genai_1.Type.STRING },
            },
            required: ["centralThesis", "arguments", "conclusion"]
        },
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
                required: ["name", "subtitle", "intro", "interpretation", "meaning", "application", "impactPhrase", "source"]
            }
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
            }
        }
    },
    required: ["info", "ratings", "characters", "whyWatch", "hiddenElements", "symbols", "characterConflicts", "exegesis", "lessons", "alternativeReadings", "spoilers", "deepEssay", "similarMovies", "realLifeStory", "synthesis", "perspectives"]
};
const DAILY_FREE_LIMIT = 3;
const buildCacheKey = (movieName, type, mode) => {
    const normalized = movieName
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
    return `${normalized}_${type}_${mode}`.slice(0, 120);
};
exports.interpretMovie = (0, https_1.onCall)({ secrets: [geminiApiKey], timeoutSeconds: 540, region: "southamerica-east1", memory: "1GiB" }, async (request) => {
    const { movieName, mode = 'profundo', type = 'filme', options } = request.data;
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
    // 2. Verificar cache compartilhado no Firestore antes de chamar a IA
    const cacheKey = buildCacheKey(String(movieName), String(type), String(mode));
    try {
        const cachedSnap = await db.doc(`analyses_cache/${cacheKey}`).get();
        if (cachedSnap.exists) {
            const cachedData = cachedSnap.data();
            if (cachedData?.analysis) {
                // Registra telemetria da pesquisa mesmo quando servida do cache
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
        const apiKey = geminiApiKey.value();
        const ai = new genai_1.GoogleGenAI({ apiKey });
        console.time("GeminiAnalysis");
        let response = null;
        let lastError = null;
        for (const modelName of MODEL_CANDIDATES) {
            try {
                const prompt = `Analise a obra: "${movieName}". Categoria: ${type}. Foco: ${options?.analysisType || 'Geral'}. Mode: ${mode}.`;
                const result = await ai.models.generateContent({
                    model: modelName,
                    contents: prompt,
                    config: {
                        responseMimeType: "application/json",
                        responseSchema: RESPONSE_SCHEMA,
                        systemInstruction: SYSTEM_INSTRUCTION(mode, type, options),
                    },
                });
                const text = result.text;
                if (!text) {
                    throw new Error(`Resposta vazia do modelo ${modelName}`);
                }
                response = JSON.parse(text);
                break;
            }
            catch (err) {
                lastError = err;
                console.error(`Erro com o modelo ${modelName}:`, err);
            }
        }
        if (!response) {
            throw lastError;
        }
        console.timeEnd("GeminiAnalysis");
        // 3. Salvar no cache compartilhado, registrar log de pesquisa e atualizar cota do usuário
        await Promise.allSettled([
            db.doc(`analyses_cache/${cacheKey}`).set({
                movieName: String(movieName),
                type: String(type),
                mode: String(mode),
                analysis: response,
                updatedAt: firestore_1.Timestamp.now(),
            }),
            db.collection("search_logs").add({
                uid: uid || null,
                query: String(movieName),
                type: String(type),
                mode: String(mode),
                fromCache: false,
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
        return response;
    }
    catch (error) {
        console.error("Erro no processamento Gemini:", error);
        throw new https_1.HttpsError("internal", "Erro ao processar análise exegética.");
    }
});
//# sourceMappingURL=gemini.js.map