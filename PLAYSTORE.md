# Publicação do Arevo na Google Play Store

Este guia descreve o que já foi configurado e os passos para publicar o app Arevo na Play Store.

---

## O que já está configurado

### 1. **app.json** (Android para Play Store)
- **`android.package`**: `com.arevo.app` — identificador único do app na Play Store  
  - Se quiser outro (ex: `com.suaempresa.arevo`), altere em `app.json` antes da primeira build.
- **`android.versionCode`**: `1` — número interno de build (o EAS pode incrementar automaticamente em builds futuros).
- **`version`**: `1.0.0` — versão exibida para o usuário na loja.

### 2. **eas.json** (EAS Build e Submit)
- **Build**
  - **production**: gera **Android App Bundle (.aab)** para a Play Store, com `autoIncrement` do `versionCode`.
  - **preview**: gera APK para testes internos.
  - **development**: build de desenvolvimento com dev client.
- **Submit**
  - Perfil **production** para Android com `track: "internal"` e `releaseStatus: "draft"` (primeiro envio como rascunho; depois você pode mudar para `production` e `completed`).

---

## Pré-requisitos

1. **Conta Google Play**
   - [Google Play Console](https://play.google.com/console) — é necessário pagar a taxa única de registro (cerca de US$ 25).

2. **Expo / EAS**
   - Conta em [expo.dev](https://expo.dev).
   - EAS CLI instalado:
     ```bash
     npm install -g eas-cli
     ```
   - Login:
     ```bash
     eas login
     ```
   - Projeto vinculado ao EAS (na primeira vez que rodar `eas build`):
     ```bash
     eas build:configure
     ```
     (Pode usar a configuração já existente em `eas.json`.)

3. **Assets**
   - Confirme que existem na pasta `assets/`:
     - `icon.png` (1024×1024 recomendado)
     - `adaptive-icon.png` (ícone para Android, 1024×1024)
     - `splash-icon.png` (splash screen)

---

## Passo a passo para a primeira publicação

### 1. Ajustar o package name (opcional)
Se quiser outro identificador (ex: `com.suaempresa.arevo`), edite em `app.json`:

```json
"android": {
  "package": "com.suaempresa.arevo",
  ...
}
```

Depois disso, **não mude mais** o `package` — a Play Store identifica o app por ele.

### 2. Gerar a build de produção (AAB)
No diretório do projeto:

```bash
eas build --platform android --profile production
```

- O EAS vai pedir para criar/gerenciar **credenciais de assinatura** (keystore) para Android. Escolha **Let EAS manage** para a primeira vez.
- Ao terminar, você terá um **.aab** na página do build no [expo.dev](https://expo.dev) (e um link para download).

### 3. Primeiro envio: manual na Play Console
A **primeira** versão do app na Play Store precisa ser enviada **manualmente**:

1. Acesse [Google Play Console](https://play.google.com/console).
2. Crie um novo app (se ainda não existir) e preencha nome, idioma, tipo (app/jogo), etc.
3. Em **Release** → **Production** (ou **Testing** → **Internal testing** para testar antes), crie uma nova release.
4. Faça upload do arquivo **.aab** que você baixou do EAS.
5. Preencha as notas da release e salve.

Depois disso, você pode usar **EAS Submit** para envios automáticos (ver abaixo).

### 4. Envios seguintes com EAS Submit (opcional)
Para enviar builds automaticamente para a Play Store:

1. **Service Account no Google Cloud**
   - Crie um [Service Account](https://docs.expo.dev/submit/android/#google-service-account) com permissão para a Play Console e baixe o JSON da chave.
   - No projeto:
     ```bash
     eas credentials
     ```
   - Configure o caminho do JSON em `eas.json` no perfil de submit, por exemplo:
     ```json
     "submit": {
       "production": {
         "android": {
           "track": "production",
           "releaseStatus": "completed",
           "serviceAccountKeyPath": "./google-service-account.json"
         }
       }
     }
     ```
   - Não faça commit do ficheiro `google-service-account.json` (mantenha-o no `.gitignore`).

2. **Build + envio automático**
   ```bash
   eas build --platform android --profile production --auto-submit
   ```

---

## Checklist da Play Store

Antes de publicar em produção, confirme na Play Console:

| Item | Onde |
|------|------|
| **Política de privacidade** | URL em Store settings / Política do app |
| **Descrição curta e longa** | Store listing |
| **Ícones e gráficos** | Store listing (ícone 512×512, feature graphic, etc.) |
| **Categoria do app** | Store listing |
| **Classificação etária** | Conteúdo do app |
| **Público-alvo** | Conteúdo do app (crianças ou não) |
| **Permissões** | Declare e justifique as permissões que o app usa (ex: câmera, fotos) |
| **Declaração de dados** | Formulário sobre coleta e compartilhamento de dados |

---

## Comandos úteis

```bash
# Build de produção (AAB para Play Store)
eas build --platform android --profile production

# Build de preview (APK para testes)
eas build --platform android --profile preview

# Enviar última build para a Play Store (após configurar Service Account)
eas submit --platform android --profile production --latest

# Ver credenciais e versões
eas credentials
eas build:version:set   # Sincronizar versionCode com a Play Store, se precisar
```

---

## Versões

- **Versão visível ao usuário**: `version` em `app.json` (ex: `1.0.0`). Altere manualmente a cada release pública.
- **versionCode (Android)**: com `appVersionSource: "remote"` e `autoIncrement: true` no `eas.json`, o EAS incrementa automaticamente a cada build de produção.

Se precisar definir o `versionCode` manualmente (ex: para alinhar com um app já publicado), use:

```bash
eas build:version:set
```

e siga as instruções no terminal.

---

## Resumo

1. **Já feito**: `package`, `versionCode`, `version` no `app.json`; `eas.json` com build production (AAB) e submit.
2. **Você precisa**: conta Play Console, conta EAS, assets em `assets/`, primeira build com `eas build --platform android --profile production`.
3. **Primeira publicação**: upload manual do .aab na Play Console.
4. **Depois**: configurar Service Account e usar `eas submit` ou `--auto-submit` para automatizar.

Para dúvidas oficiais: [Expo – Submit to Google Play Store](https://docs.expo.dev/submit/android/) e [Google Play Console Help](https://support.google.com/googleplay/android-developer).
