# Checklist de Implementação - Decifra

## [2026-04-28] Otimização UI/UX e Semântica

- [x] Corrigir carregamento de imagens (Pasta Public)
- [x] Aumentar densidade e profundidade das respostas da IA
- [x] Ajustar fontes e tamanhos para eliminar scroll e cortes
- [x] Refinar fluxo de visualização rica de comentários

## [2026-04-28] Diagnóstico e Correção de Latência (Geração de Resposta)

- [x] Renomear card de "Personagens" para "Visões" (Snippet de Pensadores)
- [x] Aumentar timeout da Cloud Function para 540s (GCP Max)
- [x] Incrementar memória da Cloud Function para 1GiB (Performance)
- [x] Renomear MusicResultScreen para DecifraResultScreen (Unificação UI)
- [x] Refatorar backend para Tom Erudito (Nota 10)
- [x] Implementar voz em primeira pessoa para Pensadores ("Eu")
- [x] Redesenhar cabeçalho da visão detalhada (Horizontal: Retrato Esq. | Nome Centro | Voltar Dir.)
- [x] Exigir Versículos Bíblicos (Paulo/Salomão) e Citações Eruditas no impactPhrase
- [x] Otimizar preenchimento do card (5-8 linhas por seção de análise)
- [x] Especificar diretrizes por categoria (Filmes, Livros, Músicas)
- [x] Eliminar barra de rolagem visualmente (Otimização máxima de espaço)
- [x] Corrigir erro de divs não fechadas no Frontend
- [x] Adicionar Fallback de imagens para Pensadores
- [x] Deploy das Cloud Functions atualizado
- [x] Otimizar prompt para concisão extrema no JSON
- [x] Implementar UI detalhada das "Visões" com capitular e seções (Conforme imagem)
- [x] Corrigir "Tela Preta": Adicionada segurança (optional chaining) em todos os acessos a dados da API no MusicResultScreen.
- [x] **Densidade da IA**: Configurado prompt para exigir mínimo de 3 frases densas por seção de análise.
- [x] **Commit**: Alterações salvas no repositório e enviadas (Push OK).
- [x] **Deploy**: Cloud Functions enviadas com sucesso para o servidor (Deploy OK).
- [x] Atualizar RESPONSE_SCHEMA para 10 pensadores com 8 campos cada
- [x] Validar deploy e estabilidade da resposta (Concluído)
- [x] **Diagnóstico**: Identificado que o modelo primário (`gemini-2.5-flash`) não existe, causando falha e atraso por fallback automático.
- [x] **Diagnóstico**: A barra de progresso travava em 98% de forma rígida, dando a impressão de que o app havia parado.
- [x] **Correção**: Atualizado `MODEL_CANDIDATES` no backend para usar `gemini-1.5-flash` como primário.
- [x] **Melhoria UI**: Ajustada animação de carregamento no `App.tsx` para progresso assintótico (fica mais lento após 90%, mas nunca para totalmente), eliminando a percepção de travamento.
- [x] **Análise**: Confirmado que a densidade do JSON solicitado (10 pensadores + ensaio profundo) exige naturalmente ~30-40s de processamento da IA.

## [2026-12-22] Preparação para Google Play Store (TWA — "Decifra")

- [x] Diagnóstico completo PWA/TWA, domínio ativo (`decifra-premium.web.app`) e políticas da Google Play
- [x] Gerar ícones dedicados (`public/icons/icon-192.png`, `icon-512.png` e `icon-maskable-512.png`) e atualizar `public/manifest.json`
- [x] Criar página pública `public/excluir-conta.html` e atualizar links em `politica-de-privacidade.html` e `termos-de-uso.html`
- [x] Implementar Cloud Function `deleteAccount` (Firestore recursiveDelete + Firebase Auth) e helper `deleteUserAccount()` em `src/services/authAndBilling.ts`
- [x] Criar camada TWA / Google Play Billing (`src/services/playBilling.ts`) usando Digital Goods API + Payment Request API
- [x] Configurar `android-twa/twa-manifest.json` (nome `Decifra`, `com.decifra.app`, Play Billing habilitado), `android-twa/README.md` e proteger keystores/builds no `.gitignore`
- [x] Adequar `termos-de-uso.html` e `politica-de-privacidade.html` às exigências da Google Play (faturamento duplo Mercado Pago + Google Play Billing, política de IA generativa, idade mínima 13+, canal de denúncia e exclusão de conta)
- [x] Implementar Cloud Function `verifyPlayPurchase` (validação Google Play Developer API + `acknowledge` automático)
- [x] Conectar botão "Excluir minha conta" (com confirmação em 2 etapas), links legais/denúncia de IA e checkout híbrido (Mercado Pago na Web/Mobile + Play Billing no TWA) no `App.tsx`
- [x] Criar guia pronto de preenchimento do Google Play Console (`android-twa/PLAY_STORE_CHECKLIST.md`)
- [x] Fazer `firebase deploy --only hosting` para publicar todas as adequações do PWA/Dashboard em `https://decifra-premium.web.app`
- [ ] Configurar `PLAY_SERVICE_ACCOUNT_JSON` e fazer `firebase deploy --only functions`
- [x] Cadastrar **Decifra Da Vinci** (`com.fertaisetech.decifradavinci`) no Google Play Console e concluir 10/11 tarefas (Política de Privacidade, Login, Anúncios, Classificação 14+, Público-alvo 13+, Segurança dos dados, Apps gov., Financeiro, Saúde, Categoria/Contato) + gerar banner `1024×500` e atualizar projeto Android TWA via Bubblewrap
- [x] Gerar `android.keystore` (alias `decifra-upload`), compilar via Gradle e assinar `app-release-bundle.aab` em `C:\Users\famil\Desktop\play-store-upload\app-release-bundle.aab`
- [x] Cadastrar lista **"Testadores Decifra Da Vinci"** (25 e-mails) + Brasil + e-mail de feedback em **Teste fechado - Alpha** no Google Play Console
- [x] Subir `app-release-bundle.aab` (`1.0.0 (1)`, SDK 36) no **Teste fechado - Alpha** e atualizar `public/.well-known/assetlinks.json` com o SHA-256 do Play App Signing (`DE:C3:6E:...64:1A`) + deploy no Firebase Hosting
- [x] Concluir Declaração de ID de publicidade (`Não`) e **enviar Teste Fechado (Alpha — Versão 1.0.0 (1), 25 testadores, Brasil) para revisão do Google** em 24/12/2026
- [x] **Teste Fechado (Alpha) APROVADO E PUBLICADO** pelo Google Play em 24/12/2026 (`1.0.0 (1)`, links ativos para os 25 testadores)
- [ ] Enviar o link aos 25 testadores e cumprir os 14 dias contínuos (mín. 12 testadores) para liberar **Produção**
- [x] Barra superior de predefinições de tela (`DevicePreviewShell`: Xiaomi Poco X4 Pro `393×873`, iPhone 16 `393×852`, Samsung Galaxy Tab S6 `800×1280` e Desktop) para visualização local fiel em diferentes dispositivos
- [x] Corrigir corte/truncamento de título e subtítulo no cabeçalho detalhado das seções (`DecifraResultScreen.tsx`) e compactar botão "Voltar" no mobile
- [x] Implementar Fase 1 (Desktop) do **Dashboard Completo Editorial** (`DecifraFullDashboard.tsx`) com botão ao lado de Compartilhar, 7 seções temáticas, caderno interativo (`localStorage`) e suporte a Imprimir/PDF
- [x] Buscar e distribuir múltiplas imagens distintas por obra (`fetchGalleryImages` em `image-search.ts`: pôster, backdrop/cenas TMDB, Wikipédia, Google Books e iTunes) nas seções do Dashboard Completo
- [x] Enriquecer `MovieAnalysis` (`dashboardMeta` opcional), `omdbSearch` (`exactTitle`), fundo atmosférico do Hero mais nítido, notas reais (IMDb/Rotten Tomatoes/Metacritic), experimento de padrão do título e tags temáticas no caderno sem impactar o modo tradicional
- [x] Implementar Fase 2 (Mobile Premium) do Dashboard Completo: mini-pôster alinhado ao título sem cortes na dobra, fundo atmosférico enquadrado no topo, notas reais TMDB/OMDb nos cards do Hero e correção definitiva do pôster no modo tradicional
- [x] Exibir todas as 7 abas de navegação do Dashboard Completo em pílulas centralizadas no mobile (sem barra de rolagem horizontal e com destaque ativo)
- [x] Melhorias pré-Teste Fechado: nova **Loja do App** (`StoreView.tsx` estilo Exegese com Free/VIP/Premium + periodicidade + cupom), **Dashboard Completo** mais compacto (`max-w-6xl`), deduplicação de parágrafos, imagem de fundo real mais visível, geração direta de **PDF** (`html2canvas` + `jspdf`) e eliminação do flash do logo antes do pôster

## [2026-12-23] Painel do Gestor (Admin) e Perfil Completo (Nome, Foto e WhatsApp)

- [x] Implementar Cloud Functions exclusivas do gestor (`getAdminDashboard` com filtros 7d/30d/90d/180d/365d/all e `adminUpdateUserPlan` para vouchers/cortesias)
- [x] Registrar telemetria real de pesquisas (`search_logs`, `totalSearches`, `lastSearchQuery`, `lastActiveAt`) em `functions/src/gemini.ts` (inclusive em hits de cache)
- [x] Reforçar `firestore.rules` bloqueando escrita direta pelo cliente em `totalSearches`, `paymentProvider` e `voucherNote`
- [x] Criar `src/services/userProfile.ts` (máscara WhatsApp, redimensionamento de foto 256×256, sincronização com Google Auth) e `src/components/CompleteProfileModal.tsx`
- [x] Criar Dashboard Admin responsivo Desktop/Mobile (`src/components/AdminDashboardModal.tsx`) com KPIs, ranking de obras, templates editáveis de WhatsApp, liberação de voucher e exportação CSV
- [x] Integrar Painel do Gestor (exclusivo para `fernando.daraujo10@gmail.com` e `fertaisetech@gmail.com`) e Perfil Completo no `App.tsx`
- [x] Atualizar `politica-de-privacidade.html` e `android-twa/PLAY_STORE_CHECKLIST.md` (Data Safety: Telefone/WhatsApp + Foto de perfil)
- [x] Fazer `firebase deploy` (Hosting + Functions + Firestore Rules) para publicar o Painel do Gestor, Perfil Completo, `deleteAccount`, `verifyPlayPurchase` e telemetria de pesquisas em `https://decifra-premium.web.app`

## [2026-12-24] Plano 1 — Motor de Pesquisa Rápido, Grounding Factual e 5 Curiosidades

- [x] Remover trava oculta de 3 buscas/dia do autocomplete (`src/core/search-engine.ts`), proteger Google Books com timeout curto contra `429`, suportar busca por Artista no iTunes e adicionar LRCLIB no autocomplete musical
- [x] Criar módulo de Grounding Factual (`functions/src/grounding.ts`): busca sinopse/elenco no TMDB, letra real no LRCLIB + metadados no Deezer e ficha na Open Library antes de chamar a IA
- [x] Reescrever prompt anti-enrolação e dividir `functions/src/gemini.ts` em **2 Etapas** (`interpretMovie` rápido com `thinkingBudget: 0` + **5 Curiosidades Verificadas** e `interpretThinkers` em segundo plano para os 10 pensadores)
- [x] Exibir **5 Curiosidades** no `DecifraResultScreen.tsx` e no `DecifraFullDashboard.tsx` + loading progressivo na aba Visões
- [x] Fazer `firebase deploy` (Hosting + 6 Cloud Functions) publicando **Plano 1 + Plano 2** em `https://decifra-premium.web.app`
- [x] **Plano 2 concluído:** Franquias/Trilogias (`getMovieFranchise`), Séries por Temporada e Episódio (`getSeriesSeasons`), Lista de músicas por Cantor (`getArtistTopTracks` via Deezer), YouTube + Letra completa na tela (`MediaExtrasPanel`), colar link do YouTube na busca e Captador de Som (`recognizeAudio`)
- [ ] *(Opcional)* Configurar chave `AUDD_API_TOKEN` nas variáveis do Firebase Functions para ativar o reconhecimento de áudio ambiente em produção

## [2026-12-24] QA Mobile (Poco X4 Pro 393×873), Estabilidade e Sincronização Git

- [x] Corrigir cache do Service Worker (`public/sw.js` `decifra-vinci-v6`, `no-store` em navegação SPA e proteção para `/assets/`) + `lazyWithRetry` no `App.tsx` (elimina erro de chunk após deploy)
- [x] Corrigir letras invisíveis no modal **Sobre o app**, contraste do botão `INTERPRETAR AGORA` desabilitado e botão **Reportar conteúdo gerado por IA**
- [x] Ajustar textos mobile (`Fechar` sem `(Esc)`, `E-mail`) e feedback do botão `Idioma` (mantendo textos da Loja conforme solicitado)
- [x] Atualizar e-mails de gestor para `fernando.daraujo10@gmail.com` e `fertaisetech@gmail.com` no frontend e backend
- [x] Publicar atualização no Firebase Hosting e fazer `git commit` + `git push origin main`
- [x] PDF do Dashboard com imagens reais (`functions/src/imageProxy.ts` + `src/core/pdf-image-loader.ts` + pôster, backdrop, cenas de narrativa/bastidores, logo e retratos dos pensadores em `DecifraFullDashboard.tsx`)

## [2026-12-25] PDF 100% Fiel ao Dashboard Completo

- [x] Blindar `src/core/pdf-image-loader.ts` com timeouts em todas as etapas (`fetch`, `FileReader`, `Image`) e conversão segura de qualquer `data:image/*` para JPEG via canvas
- [x] Reconstruir `handleDownloadPdf` em `src/components/DecifraFullDashboard.tsx` com todas as 8 seções completas do Dashboard: Hero + Aviso de Spoiler + 3 cards de métricas, Visão Geral + Ficha Técnica em tabela + 4 cards de resumo, Os Números com barras visuais coloridas, História Ato a Ato em cards + Final em uma frase, Personagens e Conflitos completos, O Enigma na Vida Real + Numerologia do Título (3 cards), Curiosidades + Reflexão, Grandes Pensadores com retratos e paginação segura linha a linha, Perguntas + Minhas Notas + Fontes e Créditos
- [x] Adicionar timeout global (6,5s) no carregamento de imagens, higienização Latin-1 completa para acentos no `jsPDF` e botão/link de fallback **"Abrir PDF"** ao lado do aviso de sucesso (garantindo abertura/download no Desktop, Mobile e WebView)
- [x] Validar 10/10 testes unitários (`npm run test:run`) e build de produção (`npm run build`)
- [x] Refinar fidelidade visual do PDF ao Dashboard real: Hero atmosférico claro com fundo sépia suavizado (`createAtmosphericBackdropForPdf`) + título com última palavra em vinho `#A32018` + pôster com legenda dourada à direita, layout em 2 colunas (Visão Geral + Ficha Técnica íntegra, Personagens + Dilemas + Cena, Enigma + Imagem lateral, Curiosidades + Bastidores, Reflexão em grade 2×2), correção do vazamento de texto no card *Leitura espiritual*, correção da página em branco nos Pensadores, acentuação completa em Português e barra superior do Dashboard sem quebra no mobile
- [x] Corrigir navegação do botão **Voltar nativo do celular** (SPA Back Navigation / History API) com `src/core/navigation-history.ts` (`useBackLayer`), conectado a `App.tsx` e `DecifraResultScreen.tsx` (retorna 1 passo por vez: Modais → Dashboard Completo → Pensador → Seção → Resultado → Pesquisa → Home) + testes unitários em `src/core/navigation-history.test.ts`
- [x] Expandir navegação nativa SPA (6 ajustes): histórico real entre abas (`tabBackStackRef`), fechamento de listas de busca/histórico/faixas de artista, aba de topo do resultado (`topSectionId`), painéis de Episódios/Letra em `MediaExtrasPanel.tsx`, confirmação de exclusão de conta (`confirmDeleteAccount`), scroll automático ao topo nas trocas de tela e preservação de `window.history.state` nos `replaceState` (`App.tsx` e `DevicePreviewShell.tsx`)
- [x] Blindagem invisível de estabilidade (sem alterar o visual): `src/core/safe-storage.ts` contra `SecurityError`/`QuotaExceededError` (`App.tsx`, `usage-free.ts`, `version-checker.ts`), proteção contra race condition em `interpretThinkers` (requestId em filmes, livros e músicas), eliminação de `<img src="">` vazio em `DecifraFullDashboard.tsx` e aviso discreto de modo offline (`navigator.onLine`)
- [x] Criar atalho global `@gd` (`C:\Users\famil\.gemini\GEMINI.md` + skill global `C:\Users\famil\.gemini\config\skills\gd\SKILL.md`) para executar `git commit` + `git push` + `firebase deploy` em qualquer projeto

## [2026-12-26] Filmes & Séries — Modo "Vale a Pena?", Match % (1 a 3 Filmes) e Parecidos

- [x] Criar Cloud Functions em `functions/src/movieAdvisor.ts` (`evaluateMovieWorth`, `compareMoviesMatch` com 1 a 3 referências, e `getSimilarMovies` com filtro anti-filme-fraco via TMDB + OMDb + Gemini + cache Firestore 7 dias) e exportar em `functions/src/index.ts`
- [x] Criar serviço frontend tipado `src/services/movieAdvisor.ts` e painel responsivo `src/components/MovieAdvisorPanel.tsx` com 3 modos: **Vale a Pena?** (sem spoiler + orçamento/produção + notas reais), **Match %** (1 a 3 filmes de referência + afinidade individual + radar 5 dimensões) e **Parecidos** (curadoria com filtros rápidos e 1 clique para avaliar ou decifrar)
- [x] Integrar seletor de submodos (`Decifrar` | `Vale a Pena?` | `Match %` | `Parecidos`) na aba **Filmes e Séries** em `App.tsx` com suporte ao botão Voltar nativo (`useBackLayer`)
- [x] Adicionar testes unitários em `src/components/MovieAdvisorPanel.test.tsx` e validar builds (frontend + Cloud Functions)
- [x] Publicar 3 novas Cloud Functions (`evaluateMovieWorth`, `compareMoviesMatch`, `getSimilarMovies`) em `southamerica-east1`
- [x] Evolução UX Filmes & Séries: resultados de **Vale a Pena?**, **Match %** e **Parecidos** em tela cheia com botão `← Nova pesquisa` e Voltar nativo (`MovieAdvisorPanel.tsx` + `App.tsx`)
- [x] Simplificar busca **Decifrar** em Filmes & Séries (removendo dropdown/chips redundantes) e tornar o modo **Sem Spoiler** funcional na proteção do Final Explicado
- [x] Adicionar seletor de 3 formatos no resultado (`DecifraResultScreen.tsx`): **Editorial** (novo padrão limpo estilo Vale a Pena?), **Cards** (grade 2×2 atual) e **Dossiê · PDF** (Dashboard completo), persistindo preferência do usuário
- [x] Criar **Cofre Cinematográfico de Spoiler** (`src/components/SpoilerVault.tsx`) com blur profundo, selo/cadeado dourado animado (`Lock → Unlock`), botão **Destrancar segredo** e opção **Trancar novamente**, integrado em Filmes/Séries e Livros
- [x] Criar **Biblioteca Offline** (`src/core/offline-library.ts` com IndexedDB + fallback `safeStorage` e `src/components/OfflineLibrarySection.tsx`) substituindo *Sugestões de Hoje* pelos últimos 3 a 6 cards salvos no dispositivo em **Filmes e Séries**, **Livros** e **Músicas** (abertura instantânea sem internet) + testes em `src/core/offline-library.test.ts`
- [x] Padronizar busca limpa em **Livros** (com toggle `SEM SPOILER / COM SPOILER` conectado ao Cofre) e **Músicas** (removendo dropdowns/chips redundantes)
- [x] Reordenar seletor de formatos no resultado (`DecifraResultScreen.tsx`) para **Dossiê · PDF** | **Editorial** | **Cards**
- [x] **Fase 2 concluída:** expandir **Vale a Pena?**, **Match % (1 a 3 obras)** e **Parecidos** (com tela cheia, retorno rápido e botão Voltar nativo) também para **Livros** (Google Books + Open Library + Gemini) e **Músicas** (iTunes + Gemini) em `functions/src/movieAdvisor.ts`, `src/components/MovieAdvisorPanel.tsx` e `App.tsx`
