# Decifra — Empacotamento Android TWA (Google Play Store)

Este diretório contém a configuração oficial do **Trusted Web Activity (TWA)** para publicar o **Decifra** na Google Play Store mantendo o mesmo PWA sincronizado com o Desktop/Web.

- **Nome no Android:** `Decifra Da Vinci`
- **Package ID:** `com.fertaisetech.decifradavinci`
- **Host PWA:** `https://decifra-premium.web.app`
- **Play Billing (Digital Goods API):** Habilitado em `twa-manifest.json`

---

## Pré-requisitos já verificados nesta máquina
- Node.js v24 + npm
- OpenJDK 21 (`C:\Program Files\Eclipse Adoptium\jdk-21.0.11.10-hotspot`)
- Android SDK API 36 (`%LOCALAPPDATA%\Android\Sdk`)

---

## Passo a passo para gerar o `.aab` (App Bundle)

> **Importante:** Antes de rodar os comandos abaixo, faça o deploy do frontend e das functions (`firebase deploy`) para que os novos ícones (`/icons/icon-512.png`, `/icons/icon-maskable-512.png`), o `manifest.json` atualizado e `/excluir-conta.html` já estejam no ar.

### 1. Gerar sua chave de assinatura (`android.keystore`)
Rode dentro de `Decrifra/android-twa` e **guarde a senha e o arquivo `android.keystore` em local seguro** (nunca suba no Git):

```powershell
keytool -genkeypair -v -keystore android.keystore -alias decifra-upload -keyalg RSA -keysize 2048 -validity 10000
```

### 2. Gerar os arquivos do projeto Android e compilar o `.aab`
```powershell
cd Decrifra/android-twa
npx @bubblewrap/cli update --skipVersionUpgrade
npx @bubblewrap/cli build
```

Ao finalizar, será gerado o arquivo **`app-release-bundle.aab`** pronto para envio no **Google Play Console**.

### 3. Configurar Digital Asset Links (remover barra do Chrome)
1. Suba o `app-release-bundle.aab` no **Google Play Console** (Teste Fechado).
2. No Play Console, vá em **Configuração → Integridade do app → Assinatura de apps do Google Play** e copie o **Certificado SHA-256** da **Chave de assinatura do app**.
3. Adicione esse SHA-256 em `public/.well-known/assetlinks.json` (mantendo o formato com dois-pontos) e rode `firebase deploy --only hosting`.
4. Valide acessando: `https://decifra-premium.web.app/.well-known/assetlinks.json`.
