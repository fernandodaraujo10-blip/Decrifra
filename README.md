<div align="center">
  <img src="public/brand/logo-horizontal.png" alt="Decifra Da Vinci" width="680" />
</div>

# DECIFRA DA VINCI

> **Toda obra esconde um segredo.**

Aplicativo inteligente de investigação, interpretação e análise de **Filmes**, **Séries**, **Livros** e **Música**, revelando simbolismos, referências históricas, leitura crítica e a perspectiva de 10 grandes pensadores.

---

## Identidade Visual & Paleta Oficial

- **Background Principal:** `#181511`
- **Superfícies e Cards:** `#29221B`
- **Cor Primária:** `#C1A477`
- **Texto Principal:** `#E5D6BA`
- **Texto Secundário:** `#AA9980`
- **Destaque Especial (Carmim):** `#642D2D`
- **Tipografia:** `Cinzel` (títulos), `Cormorant Garamond` / `Lora` (editorial), `Inter` (interface).

---

## Executar Localmente

```bash
npm install
npm run dev
```

Prévia mobile no navegador: `http://localhost:3000/?view=mobile`

### Testes & Build

```bash
npx tsc --noEmit
npm run test:run
npm run build
cd functions && npm ci && npm run build
```

---

## Infraestrutura Preservada (Firebase & Git)

- **Firebase Project ID preservado:** `decifra-premium` (`https://decifra-premium.web.app`)
- **Cloud Functions (`southamerica-east1`):** `interpretMovie`, `tmdbSearch`, `omdbSearch`, `createCheckout`, `webhookMercadoPago`, `verifyPlan`
- **Repositório Git:** `https://github.com/fernandodaraujo10-blip/Decrifra.git` *(mantido para não quebrar remotes, CI/CD e TWA existentes; caso deseje renomear para `decifra-da-vinci` no GitHub, atualize o `origin` local com `git remote set-url origin ...`)*.

---

## Procedimento de Rollback

1. **Git:** retornar ao checkpoint anterior ao rebranding:
   ```bash
   git checkout main
   git reset --hard 468c262
   ```
2. **Firebase Hosting:** reverter para a versão anterior no console ou redeployar após o checkout do commit `468c262`:
   ```bash
   npm run build
   firebase deploy --only hosting --project decifra-premium
   ```
