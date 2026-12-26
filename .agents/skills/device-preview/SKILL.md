---
name: device-preview
description: >-
  Use this skill whenever the user asks to preview, test, or open the Decifra app
  in simulated mobile or tablet viewports (Poco X4, iPhone, Samsung Tab S6, or all
  devices side by side) at /preview.html.
---

# Device Preview (Poco X4, iPhone & Samsung Tab S6)

Esta skill orienta como iniciar e abrir o preview multi-dispositivo do **Decifra** localmente com molduras e resoluções reais para **Poco X4 Pro**, **iPhone** e **Samsung Tab S6**.

## Dispositivos Configurados

| Dispositivo | Parâmetro (`?device=`) | Resolução (Retrato) | Modo de layout |
| :--- | :--- | :--- | :--- |
| **Poco X4 Pro** | `poco-x4` | `393 × 873 px` | `/?view=mobile` |
| **iPhone** | `iphone` | `390 × 844 px` | `/?view=mobile` |
| **Samsung Tab S6** | `tab-s6` | `712 × 1138 px` | `/` (responsivo tablet) |
| **Todos lado a lado** | `all` | Os 3 simultâneos | Automático |

Parâmetros opcionais na URL:
- `orientation=landscape` para iniciar em modo paisagem.
- `zoom=auto` (ou `1`, `0.85`, `0.75`, `0.6`).

## Passos para Executar

1. **Verificar o arquivo de preview**:
   Confirme que `public/preview.html` existe na raiz do projeto.
2. **Garantir o servidor local ativo**:
   Se o servidor Vite ainda não estiver rodando na porta `3000`, inicie-o em segundo plano (`IsDaemon: true`):
   ```powershell
   npm run dev
   ```
3. **Abrir no navegador**:
   Delegue ao subagente `browser` a abertura de uma das URLs abaixo conforme o pedido do usuário:
   - Padrão (Poco X4): `http://localhost:3000/preview.html`
   - iPhone: `http://localhost:3000/preview.html?device=iphone`
   - Samsung Tab S6: `http://localhost:3000/preview.html?device=tab-s6`
   - Todos lado a lado: `http://localhost:3000/preview.html?device=all`
4. **Validação**:
   Confirme que a barra de controle superior (Poco X4, iPhone, Samsung Tab S6, Todos, Girar, Zoom, Recarregar) e o app Decifra dentro da moldura do dispositivo carregaram sem erros visíveis, deixando a aba aberta para o usuário interagir.
