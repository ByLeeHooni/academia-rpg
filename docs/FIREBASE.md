# Guia do Firebase: login com Google e Firestore

Tudo roda só com o Firebase (sem servidor próprio): **Authentication** (login Google) e **Cloud Firestore** (banco de dados em tempo real). O site continua sendo estático e funciona no **GitHub Pages** ou no **Firebase Hosting**.

## O que cada arquivo faz

| Arquivo | Função |
|---|---|
| `js/firebase/config.js` | **Aqui você cola as chaves do projeto** |
| `js/firebase/firebase.js` | Inicializa Firebase, Auth e Firestore (único arquivo que importa o SDK) |
| `js/firebase/auth.js` | Login/logout com Google e verificação do Mestre |
| `js/firebase/mapper.js` | Converte a ficha do app ⇄ documentos do Firestore |
| `js/firebase/database.js` | Criação do usuário, tempo real (`onSnapshot`) e salvamento automático |
| `js/firebase/app.js` | Liga tudo ao app |
| `firestore.rules` | **Regras de segurança** (você cola no Console) |
| `firebase.json` | Configuração opcional para `firebase deploy` |

---

## Passo 1: criar o projeto

1. Acesse <https://console.firebase.google.com> e entre com sua conta Google.
2. Clique em **Criar um projeto** (ou *Adicionar projeto*).
3. Dê um nome (ex.: `academia-rpg`). Anote o **ID do projeto**.
4. Google Analytics: pode **desativar** (não é necessário). Clique em **Criar projeto**.

## Passo 2: registrar o app Web e copiar as chaves

1. Na página inicial do projeto, clique no ícone **`</>` (Web)**.
2. Apelido do app: `Danganronpa: Shattered Reverie`. **Não** marque "Firebase Hosting" agora (veja o Passo 7). Clique em **Registrar app**.
3. Aparece um bloco `const firebaseConfig = { apiKey: ..., authDomain: ..., ... }`.
   (Depois você também o encontra em **⚙ Configurações do projeto → Geral → Seus apps → Configuração do SDK → Config**.)
4. Abra **`js/firebase/config.js`** e substitua os valores de exemplo pelos seus:

```js
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "academia-rpg.firebaseapp.com",
  projectId: "academia-rpg",
  storageBucket: "academia-rpg.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef123456"
};
```

> Essas chaves **não são segredo**: ficam visíveis no site de qualquer forma. Quem protege os dados são as **regras do Firestore** (Passo 5).

## Passo 3: ativar o login com Google

1. Menu **Build → Authentication → Começar**.
2. Aba **Sign-in method** → **Google** → **Ativar**.
3. Escolha um e-mail de suporte do projeto e **Salvar**.
4. Aba **Settings → Authorized domains** (Domínios autorizados) → **Adicionar domínio**:
   - GitHub Pages: `byleehooni.github.io` (só o domínio, sem `/academia-rpg`).
   - `localhost` já vem autorizado para testes locais.

## Passo 4: criar o Cloud Firestore

1. Menu **Build → Firestore Database → Criar banco de dados**.
2. Edição **Standard**. Local: `southamerica-east1` (São Paulo) é uma boa escolha. **Não dá para mudar depois.**
3. Modo: **Produção** (as regras do Passo 5 substituem o modo de teste).
4. **Ativar**.

## Passo 5: publicar as regras de segurança

1. Em **Firestore Database → aba Regras**.
2. Apague o conteúdo e cole o arquivo **`firestore.rules`** deste repositório.
3. Clique em **Publicar**.

O que as regras garantem:

- **Cada ficha completa** é visível ao criador e aos UIDs adicionados em `sharedWith`. Ser Mestre não concede acesso geral a fichas.
- **Campanhas** são visíveis apenas ao criador e às contas convidadas por UID; só o Mestre criador pode editá-las e excluí-las.
- **Resumo público** de ficha contém nome do personagem, nome do jogador, foto e campanha. Ele não inclui atributos, inventário, notas ou outros campos da ficha.
- **Escudo do Mestre e ameaças** ficam em documentos acessíveis só a contas Mestre.

## Passo 6 — Amigos e administração

No cabeçalho, abra **Amigos** e busque o @usuário completo. A aba **Pedidos** permite aceitar, recusar ou cancelar convites. Uma amizade não compartilha automaticamente fichas nem campanhas.

Quem tem ADM pode abrir **Amigos → Administração**, procurar uma conta e confirmar a concessão ou retirada de **Mestre** ou **ADM**. Os cargos são independentes. O menu de Mestre é atualizado ao recarregar a página. O servidor valida as permissões em cada operação e impede mudanças de cargo na própria conta e na conta dona.

Na instalação existente, a migração vincula o perfil de @leehoon uma única vez pelo UID. Alterar o nome de usuário não transfere o cargo. Em instalações novas, o operador deve provisionar o documento protegido `admins/{uid}` com `{"owner":true}` diretamente no banco. O site não permite registrar uma conta como dona.

## Passo 7: publicar o site

**GitHub Pages** (já usado): faça commit na branch `main`; o site em `https://byleehooni.github.io/academia-rpg/` já funciona (lembre do domínio autorizado no Passo 3).

**Firebase Hosting** (opcional):
```bash
npm i -g firebase-tools
firebase login
firebase init hosting     # public: .  |  single-page: Não  |  não sobrescrever index.html
firebase deploy
```
Depois adicione o domínio `SEU-PROJETO.web.app` em *Authorized domains* (já vem autorizado).

> Para testar no computador abra com um servidor (`python3 -m http.server`) e acesse `http://localhost:8000`. **Não funciona abrindo o arquivo direto (`file://`)**, porque módulos ES exigem http.

## Passo 8: conferir se está tudo certo

1. Entre com uma conta Google comum: o site cria `users/{uid}`, uma ficha em `cards/{cardId}` e um resumo em `pub/{cardId}`.
2. Mude algo na ficha (ex.: vida): o indicador do topo mostra **salvando… → salvo ✓**.
3. Recarregue: os dados voltam sozinhos.
4. Como criador, compartilhe uma ficha com o UID de outra conta e confirme o aviso. Essa conta deve conseguir abrir a ficha, mas não salvar alterações.
5. Crie uma campanha como Mestre, convide uma conta pelo UID e confirme que ela vê a campanha; uma conta sem convite não deve vê-la.

## Estrutura no Firestore

```
users/{uid}                     { profile, cardsInitialized }
cards/{cardId}                  { ownerUid, sharedWith, character, inventory, skills, extra }
cards/{cardId}/private/secrets  { sec }                       ← criador da ficha
pub/{cardId}                    { ownerUid, name, player, avatar, camp } ← resumos mínimos
campaigns/{campaignId}           { ownerUid, members, name, desc, … }
shared/meta                     { lib }                       ← Biblioteca
gm/data                         { threats, notes }             ← só o Mestre
pend/{id}                       { uid, cid, fid, lv }          ← pedidos de amizade
log/{id}       { uid, who, type, text, … }                   ← só o Mestre lê
gms/{uid}      { … }                                         ← quem é Mestre
```

> Os segredos ficam em um documento separado sob a ficha. O criador dessa ficha pode lê-los; uma pessoa autorizada a ver a ficha não recebe automaticamente acesso aos segredos.

## Limites e cuidados

- **Permissões específicas dentro da ficha** (por exemplo, quem altera Ultimate ou perícias) ainda dependem da interface. As regras garantem propriedade, compartilhamento e acesso às campanhas, mas o dono controla os campos da própria ficha.
- **Edição simultânea do mesmo trecho:** vale a última gravação.
- **Tamanho:** cada documento do Firestore tem no máximo **1 MiB**. As imagens (foto da ficha e capas de campanha) são reduzidas, mas evite dezenas de capas grandes.
- **Cota gratuita (Spark):** 50 mil leituras e 20 mil gravações por dia, mais que suficiente para uma mesa.
- **Restringir a chave (opcional):** no Google Cloud Console → *APIs e serviços → Credenciais*, limite a chave de API aos referenciadores `byleehooni.github.io/*` e `localhost/*`.
- **Dados antigos:** na primeira entrada, fichas salvas em `users/{uid}` são migradas para `cards/{cardId}`. Campanhas antigas são movidas pelo Mestre; jogadores precisam receber novos convites por UID.

## Problemas comuns

| Sintoma | Causa / solução |
|---|---|
| Tela "Configure o Firebase" | `js/firebase/config.js` ainda com os valores de exemplo |
| `auth/unauthorized-domain` | Falta adicionar o domínio em *Authentication → Settings → Authorized domains* |
| `permission-denied` | Regras não publicadas (Passo 5) ou conta sem papel de Mestre tentando algo exclusivo |
| Pop-up de login bloqueado | O app tenta redirecionamento automaticamente; libere pop-ups se persistir |
| Fica em "Carregando…" | Sem internet, bloqueador de scripts, ou aberto por `file://` |
| Não aparece o selo MESTRE | O documento `gms/{seu UID}` não existe (Passo 6) ou o UID está errado |

## Fichas privadas e campanhas com convite

As fichas completas agora são salvas em `cards/{cardId}`. O UID criador é o proprietário; somente ele e as contas incluídas em `sharedWith` conseguem ler o documento completo. Cada ficha tem controles para compartilhar com um UID, revogar o acesso de uma pessoa ou excluir a ficha. O app pede confirmação antes de conceder acesso.

Campanhas ficam em `campaigns/{campaignId}`, com `ownerUid` e uma lista `members` de UIDs convidados. Um jogador vê apenas campanhas que criou ou para as quais foi convidado. Ao abrir uma campanha, pode adicionar qualquer uma das próprias fichas. A ficha continua privada até seu criador compartilhá-la explicitamente.

Para publicar a atualização em uma instalação Firebase existente:

1. Publique o novo `firestore.rules` no Console do Firebase.
2. Entre primeiro com a conta do Mestre. O app migra as fichas antigas e move campanhas do documento compartilhado para documentos individuais.
3. Peça aos jogadores que recarreguem a página e que o Mestre os convide novamente pelo UID. Os nomes antigos em `players` não identificavam contas e não podem ser convertidos automaticamente em UIDs.

O UID da conta pode ser copiado clicando no nome da conta no cabeçalho. Os resumos públicos em `pub/{cardId}` continuam limitados a nome do personagem, jogador, foto e campanha; eles não contêm os dados da ficha.
