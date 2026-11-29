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
2. Apelido do app: `Academia RPG`. **Não** marque "Firebase Hosting" agora (veja o Passo 7). Clique em **Registrar app**.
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

- **Cada jogador só lê e edita a própria ficha** (`users/{uid}`).
- **O Mestre** (quem tem o documento `gms/{uid}`) lê e edita todas.
- **Segredos** (`users/{uid}/private/secrets`) só o Mestre lê e escreve, nem o dono.
- O jogador **não troca o próprio Ultimate** nem as habilidades de amizade da ficha.
- Campanhas e Biblioteca: todos leem, só o Mestre escreve. Ameaças e notas privadas: só o Mestre.

## Passo 6: virar Mestre (GM)

O papel de Mestre **não pode ser concedido pelo site**: é definido no Console, para ninguém se promover sozinho.

1. Abra o site e **entre com sua conta Google**.
2. **Clique no seu nome** no canto superior direito: o **UID** é copiado (também aparece no Console em *Authentication → Users*).
3. No Console: **Firestore Database → Dados → Iniciar coleção**
   - ID da coleção: `gms`
   - ID do documento: **cole seu UID**
   - Adicione um campo qualquer (ex.: `role` = `gm`) → **Salvar**.
4. Recarregue o site: aparece o selo **MESTRE** e você passa a ver todas as fichas, a Biblioteca e as Ameaças.

Para ter mais de um Mestre, repita criando um documento por UID.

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

1. Entre com uma conta Google comum (aba anônima): o site cria `users/{uid}` e `pub/{uid}` sozinho.
2. Mude algo na ficha (ex.: vida): o indicador do topo mostra **salvando… → salvo ✓**.
3. Recarregue: os dados voltam sozinhos.
4. Em outro navegador, entre como Mestre: a ficha do jogador aparece, e as mudanças de um lado surgem no outro **sem recarregar**.
5. Como jogador, tente abrir a ficha de outra pessoa: **"Ficha sem acesso"**.

## Estrutura no Firestore

```
users/{uid}
  profile    { name, email, photoURL }          ← vem da conta Google
  character  { name, ultimate{name,desc,id}, life{name,value,max}, stamina{…}, sanity{…},
               creativity, manipulation, composure, perception, intellect, presence,
               avatar, camp, ts }
  inventory  [ itens ]
  skills     [ perícias ]
  extra      { talentos, amizade (bonds), habilidades de amizade, notas, status extras… }
  private/secrets   { sec{…} }                  ← só o Mestre

pub/{uid}      { name, avatar, camp [, talent, rewards] }   ← visível a quem está logado
shared/meta    { camps, lib }                                ← campanhas e Biblioteca
gm/data        { threats, notes }                            ← só o Mestre
pend/{id}      { cid, fid, lv }                              ← pedidos de liberação
log/{id}       { uid, who, type, text, … }                   ← só o Mestre lê
gms/{uid}      { … }                                         ← quem é Mestre (criado no Console)
```

> Os `secrets` ficam num documento separado de propósito: o Firestore controla acesso por documento, e assim o jogador não consegue ler os próprios segredos.

## Limites e cuidados

- **Permissões finas são da interface.** As regras garantem dono/Mestre, segredos, Ultimate e habilidades de amizade. Já "só o Mestre adiciona perícia" e "só o Mestre libera amizade" são regras do app: alguém técnico, editando o próprio documento, poderia burlá-las. Endurecer isso exige mais regras (ou Cloud Functions, que usam servidor).
- **Edição simultânea do mesmo trecho:** vale a última gravação.
- **Tamanho:** cada documento do Firestore tem no máximo **1 MiB**. As imagens (foto da ficha e capas de campanha) são reduzidas, mas evite dezenas de capas grandes.
- **Cota gratuita (Spark):** 50 mil leituras e 20 mil gravações por dia, mais que suficiente para uma mesa.
- **Restringir a chave (opcional):** no Google Cloud Console → *APIs e serviços → Credenciais*, limite a chave de API aos referenciadores `byleehooni.github.io/*` e `localhost/*`.
- **Dados antigos:** as fichas que estavam apenas no `localStorage` do navegador **não são migradas** (cada pessoa começa com a ficha criada no primeiro login).

## Problemas comuns

| Sintoma | Causa / solução |
|---|---|
| Tela "Configure o Firebase" | `js/firebase/config.js` ainda com os valores de exemplo |
| `auth/unauthorized-domain` | Falta adicionar o domínio em *Authentication → Settings → Authorized domains* |
| `permission-denied` | Regras não publicadas (Passo 5) ou conta sem papel de Mestre tentando algo exclusivo |
| Pop-up de login bloqueado | O app tenta redirecionamento automaticamente; libere pop-ups se persistir |
| Fica em "Carregando…" | Sem internet, bloqueador de scripts, ou aberto por `file://` |
| Não aparece o selo MESTRE | O documento `gms/{seu UID}` não existe (Passo 6) ou o UID está errado |
