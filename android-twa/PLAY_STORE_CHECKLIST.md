# Guia Pronto para Preenchimento — Google Play Console (Decifra)

Use este arquivo como referência na hora de cadastrar o **Decifra** no Google Play Console. Todas as respostas já estão alinhadas com o código e com as políticas atuais da Google Play.

---

## 1. Identificação do Aplicativo
- **Marca oficial:** `Decifra Da Vinci`
- **Nome na Play Store:** `Decifra Da Vinci: Filmes e Séries` (ou `Decifra Da Vinci` se o campo limitar em 30 caracteres)
- **Slogan:** `Todo filme esconde um segredo.`
- **Package ID:** `com.fertaisetech.decifradavinci`
- **Idioma padrão:** Português (Brasil) — `pt-BR`
- **App ou Jogo:** Aplicativo
- **Gratuito ou Pago:** Gratuito (com compras/assinaturas no app)
- **Categoria:** Entretenimento (ou Educação)
- **E-mail de suporte:** `fertaisetech@gmail.com`
- **Site:** `https://decifra-premium.web.app`

---

## 2. Textos da Ficha da Loja (copiar e colar)

### Descrição curta (máx. 80 caracteres — 74 usados)
`Filmes, séries, livros e músicas decifrados por IA sob grandes pensadores.`

### Descrição completa
```text
Descubra o que está escondido nas entrelinhas das obras que marcaram você.

O Decifra utiliza Inteligência Artificial para entregar análises profundas, claras e envolventes de filmes, séries, livros e músicas — revelando finais explicados, camadas ocultas, simbolismos e a visão de grandes pensadores da filosofia, psicologia e literatura.

O QUE VOCÊ ENCONTRA NO DECIFRA:
• Filmes e Séries: final explicado, simbolismos, arcos narrativos e mensagem central.
• Livros e Autores: exegese de temas centrais, camadas filosóficas e contexto da obra.
• Músicas e Artistas: interpretação de letras, emoções, metáforas e contexto histórico.
• Visão de 10 Grandes Pensadores: explore cada obra pela lente de Freud, Jung, Nietzsche, Sócrates, Dostoiévski, Viktor Frankl, Sartre, Maquiavel, Salomão e Paulo.
• Sincronização Multiplataforma: sua conta e histórico ficam sincronizados entre o aplicativo Android e o acesso no Desktop.

PLANOS:
• Teste gratuitamente com créditos iniciais.
• Assine o Decifra Premium (Mensal, Trimestral, Semestral ou Anual) para desbloquear análises ilimitadas.

Política de Privacidade: https://decifra-premium.web.app/politica-de-privacidade.html
Termos de Uso: https://decifra-premium.web.app/termos-de-uso.html
```

---

## 3. URLs Obrigatórias (já criadas e prontas após `firebase deploy`)
- **Política de Privacidade:** `https://decifra-premium.web.app/politica-de-privacidade.html`
- **Termos de Uso:** `https://decifra-premium.web.app/termos-de-uso.html`
- **Exclusão de Conta e Dados:** `https://decifra-premium.web.app/excluir-conta.html`
- **Digital Asset Links:** `https://decifra-premium.web.app/.well-known/assetlinks.json`

---

## 4. Formulário "Segurança dos Dados" (Data Safety)
- **O app coleta ou compartilha dados de usuário?** Sim (coleta; não vende nem compartilha para anúncios).
- **Todos os dados são criptografados em trânsito?** Sim (HTTPS/TLS).
- **Você oferece uma maneira de os usuários solicitarem a exclusão dos dados?** Sim → URL: `https://decifra-premium.web.app/excluir-conta.html` (e botão no app em *Configurações → Conta*).
- **Tipos de dados coletados:**
  1. **Informações pessoais → Nome, Endereço de e-mail e Número de telefone (WhatsApp):** Coletado · Finalidade: Funcionalidade do app, Gerenciamento de conta e Comunicação/Vouchers (com opt-in LGPD).
  2. **Informações pessoais → IDs de usuário:** Coletado · Finalidade: Funcionalidade do app e Gerenciamento de conta.
  3. **Fotos e vídeos → Foto de perfil:** Coletado (avatar escolhido pelo usuário ou foto da conta Google) · Finalidade: Funcionalidade do app e Personalização de conta.
  4. **Informações financeiras → Histórico de compras:** Coletado (apenas status do plano/token de assinatura; não coletamos cartão) · Finalidade: Funcionalidade do app e Gerenciamento de conta.
  5. **Atividade no app → Interações no app / Histórico de pesquisas no app:** Coletado · Finalidade: Funcionalidade do app e Personalização (sincronização do histórico).

---

## 5. Outras Declarações Obrigatórias no Play Console
- **Anúncios:** Não contém anúncios.
- **Acesso ao app (para revisores do Google):** Criar uma conta de teste (e-mail + senha) no Firebase Auth e fornecer as credenciais na seção *Acesso ao app* do Play Console.
- **Conteúdo gerado por IA (AI-Generated Content):**
  - Declarar que o app usa IA generativa (Google Gemini).
  - Informar que há opção de reportar conteúdo inadequado dentro do app (*Configurações → Privacidade → Reportar conteúdo gerado por IA*).
- **Público-alvo:** 13 anos ou mais (marcar 13–15, 16–17 e 18+, **não** marcar menores de 13 anos).
- **Classificação Indicativa (IARC):** Preencher questionário (Conteúdo cultural/educacional com IA → esperado Livre ou 12+).

---

## 6. Produtos de Assinatura (Google Play Billing)
Em **Monetizar → Produtos → Assinaturas**, cadastrar exatamente estes 4 IDs (já mapeados em `src/services/playBilling.ts` e `functions/src/verifyPlayPurchase.ts`):

| Plano | Product ID (SKU) |
|---|---|
| Mensal | `decifra_mensal` |
| Trimestral | `decifra_trimestral` |
| Semestral | `decifra_semestral` |
| Anual | `decifra_anual` |

Depois de vincular a **Conta de Serviço** do Google Cloud ao Google Play Console (permissão: *Ver dados financeiros* e *Gerenciar pedidos e assinaturas*), configure o secret no Firebase:
```powershell
firebase functions:secrets:set PLAY_SERVICE_ACCOUNT_JSON
firebase deploy --only functions
```

---

## 7. Ativos Gráficos Necessários no Play Console
- **Ícone do app:** `512 × 512 px` PNG → já pronto em `public/icons/icon-512.png`.
- **Gráfico de recursos (Feature Graphic):** `1024 × 500 px` PNG/JPG (criar banner com logo + frase "Decifra — Filmes, Séries, Livros e Músicas com IA").
- **Capturas de tela de celular:** mínimo 2 (máx. 8) → já temos 4 prontas em `public/screenshot-mobile.png` até `screenshot-mobile-4.png` (`1080 × 2337 px`).
