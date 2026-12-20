# Danganronpa: Shattered Reverie

## Produção na Cloudflare

Abra [Danganronpa: Shattered Reverie](https://dsrf.pages.dev/#agentes). A branch `feature/cloudflare` contém o aplicativo. A branch `main` mantém os redirecionamentos do GitHub Pages, incluindo consulta e fragmento.

O Pages serve `dist/` e encaminha apenas `/api/*` ao Durable Object `Reverie` do Worker `dsrf-api`. A instância `production` usa SQLite para documentos e sprites, transações síncronas para gravações e WebSocket com hibernação. As permissões e mutações em Rust são compiladas para WebAssembly. A autenticação continua no Firebase do projeto academia-rpg. A versão em produção não usa PostgreSQL, Firestore ou R2. Consulte os [limites gratuitos](https://developers.cloudflare.com/durable-objects/platform/pricing/) antes de aumentar a carga.

### Atualização da produção

Use a conta Cloudflare do projeto, Node.js, Wrangler e Rust estável. Mantenha os nomes da classe, do Worker e da instância. A chave Web do Firebase está configurada em `FIREBASE_API_KEY` no Worker. O domínio dsrf.pages.dev deve permanecer autorizado no Firebase.

```sh
npm ci
npm run build
rustup target add wasm32-unknown-unknown
cargo build --locked --release --manifest-path edge/Cargo.toml --target wasm32-unknown-unknown
npm run test:edge
wrangler deploy -c edge/wrangler.toml
cd edge/pages
wrangler pages deploy --project-name dsrf --branch main
```

Verifique [a saúde da API](https://dsrf.pages.dev/api/health), o login e o Tribunal. Os testes usam Miniflare em loopback, dados sintéticos e Edge. Para outro Chromium configure BROWSER_CHANNEL. Nunca publique o ambiente de testes ou arquivos de backup.

A transferência inicial usou `edge/transfer.js` apenas durante a importação, com segredo temporário e banco vazio. O endpoint foi desativado. O PostgreSQL antigo ficou bloqueado para gravações pelo gatilho `dsrf_moved`. As alterações novas só existem na Cloudflare. Antes de restaurar uma versão antiga, exporte e reconcilie as mudanças posteriores à migração.

## Versão anterior com PostgreSQL

O código anterior contém o servidor híbrido e a interface do RPG. O pacote estático anterior está na tag `backup/pre-hibrida-2872802`. O código da tag continua usando Firestore. Cada versão grava em seu próprio banco.

## Componentes

| Área | Implementação |
| --- | --- |
| Navegação, listas, ficha, atributos, perícias e status | React e TypeScript em `web/interface.tsx` |
| Abas, janelas, biblioteca, rolagens e comandos existentes | JavaScript em `js/`, integrado à interface React |
| Tribunal independente | React Three Fiber, Drei, Three.js e o mapa em `assets/trial-grounds` |
| API e permissões | Rust e Axum em `server/src` |
| Persistência | PostgreSQL com documentos JSONB, revisões e transações |
| Atualização ao vivo | WebSocket em `/api/live` e consultas autenticadas em `/api/read` |
| Imagens das expressões | Bucket privado Cloudflare R2 ou pasta local fora de `dist` |
| Login | Firebase Authentication. O servidor verifica o token e usa o UID existente. |

O cliente envia mutações para `/api/commit`. O servidor verifica os vínculos com as campanhas e a propriedade das fichas. Os comandos de debate validam o desconto de 3 ou 6 de Concentração na mesma transação da reação. O socket avisa quais tipos de dados mudaram. As consultas reaplicam as permissões antes de devolver o conteúdo. Uma reconexão atualiza as consultas ativas.

## Execução

Use Node.js 22 ou superior, Rust estável com Cargo e PostgreSQL. No Linux, instale também pkg-config e os cabeçalhos de desenvolvimento do OpenSSL. Execute na raiz do projeto.

```sh
npm ci
npm run build
cargo build --locked --manifest-path server/Cargo.toml
```

Defina as variáveis de ambiente no processo do servidor. Ele não lê um arquivo .env automaticamente.

| Variável | Uso |
| --- | --- |
| DATABASE_URL | Conexão PostgreSQL. Use TLS em redes públicas. No Railway a implantação usa postgres.railway.internal na [rede privada criptografada](https://docs.railway.com/networking/private-networking/how-it-works), sem TLS adicional no PostgreSQL. |
| FIREBASE_API_KEY | Chave Web do mesmo projeto que `js/firebase/config.js`. |
| LOCAL_SPRITES | Diretório privado para testes locais. Em produção, deixe ausente para ativar R2. |
| STORAGE_WORKER | URL HTTPS do Worker em `worker/`. A implantação usa essa opção com o bucket privado vinculado a SPRITES. |
| STORAGE_TOKEN | Segredo aleatório de 32 bytes em hexadecimal, igual no Railway e no segredo do Worker. Nunca enviar ao navegador. |
| R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID e R2_SECRET_ACCESS_KEY | Alternativa S3 direta quando STORAGE_WORKER estiver ausente. Use o endpoint HTTPS e credenciais de objetos restritas ao bucket. |
| BIND | Endereço do servidor. O padrão local é `127.0.0.1:8787`. Quando PORT é informado sem BIND, usa todas as interfaces. |

```sh
npm start
```

Abra [localhost](http://localhost:8787). Fichas e Tribunal devem usar a mesma origem. Mantenha o domínio autorizado no Firebase Authentication. A interface depende de internet para o SDK de autenticação e os módulos 3D.

## Importação e publicação

As etapas abaixo descrevem a antiga migração Firestore para PostgreSQL.

1. Faça uma cópia do banco original antes da troca. Use `FIRESTORE_ACCESS_TOKEN` com permissão de leitura e execute `node scripts/export.mjs /pasta/privada/snapshot` com um caminho novo fora do projeto. Remova o token do ambiente após a exportação. O script fixa o instante de leitura, percorre as subcoleções e salva documentos e manifesto. Os dados são privados. A autenticação permanece no Firebase.
2. Execute `node scripts/convert.mjs /pasta/privada/snapshot` para criar `postgres.ndjson`. A conversão preserva caminhos, listas, campos e horários com precisão de milissegundos.
3. Com a conexão e o armazenamento de destino configurados, execute `cargo run --locked --manifest-path server/Cargo.toml -- import /pasta/privada/snapshot/postgres.ndjson`. Use uma base vazia e um bucket separado. O importador cria o esquema e recusa sobrescrever dados. O JSONB guarda as referências às expressões. O armazenamento privado guarda os WebP. O envio de objetos é externo à transação SQL, então uma falha de importação pode deixar objetos sem referência.
4. Compare a quantidade de documentos e os dados restaurados. Valide login, convites, fichas, pacotes, Tribunal e votação com contas de teste. Antes da virada pública, suspenda temporariamente as gravações anteriores e repita a exportação em uma base nova para incluir as mudanças desde o teste. Não existe sincronização contínua entre os dois bancos.
5. O Dockerfile inclui o build web e o binário de produção. Use um serviço com HTTPS, suporte a WebSocket, banco persistente e **uma réplica**. Os avisos de mudança são distribuídos no processo. O endpoint de integridade é `/api/health`. Sirva apenas a saída de `dist/` pelo Axum. O GitHub Pages sozinho não executa o servidor.
6. Para voltar antes de aceitar novas gravações, reative a versão da tag com seu Firestore. Se já houve gravações no PostgreSQL, preserve uma cópia e reconcilie essas alterações antes de retornar. O guia `docs/FIREBASE.md` e as regras antigas são referência da versão anterior.

## Testes

- `npm test` executa os testes Rust. O build web faz a verificação de tipos.
- Para integração, crie um banco local separado chamado `reverie_qa` no servidor indicado por DATABASE_URL em 127.0.0.1. O teste usa um esquema novo, um endpoint S3 simulado e o emulador de autenticação. Compile os dois projetos em modo de desenvolvimento. Use Edge ou defina BROWSER_CHANNEL para outro canal instalado do Chromium.
- Execute `firebase emulators:exec --only auth --project demo-shattered --config tests/auth.json "npm run test:integration"`. Esse teste abre dois navegadores e verifica isolamento, votação, duelos, edição em tempo real e sprites.
- Nunca ative LOCAL_AUTH_EMULATOR em uma base com dados reais. Somente o binário de desenvolvimento aceita esse modo.

Projeto de fãs, sem afiliação com os criadores de Danganronpa. [Licença MIT](LICENSE).
