# Danganronpa: Shattered Reverie

Esta branch contém o servidor híbrido e a interface do RPG. O pacote estático anterior está na tag `backup/pre-hibrida-2872802`. O código da tag continua usando Firestore. Cada versão grava em seu próprio banco.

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
| DATABASE_URL | Conexão PostgreSQL. Use TLS no banco remoto. |
| FIREBASE_API_KEY | Chave Web do mesmo projeto que `js/firebase/config.js`. |
| LOCAL_SPRITES | Diretório privado para testes locais. Em produção, deixe ausente para ativar R2. |
| R2_ENDPOINT | Endpoint HTTPS S3 da conta Cloudflare. |
| R2_BUCKET | Nome do bucket privado. |
| R2_ACCESS_KEY_ID e R2_SECRET_ACCESS_KEY | Credenciais de objetos com leitura, gravação e remoção, restritas ao bucket. |
| BIND | Endereço do servidor. O padrão local é `127.0.0.1:8787`. Quando PORT é informado sem BIND, usa todas as interfaces. |

```sh
npm start
```

Abra [localhost](http://localhost:8787). Fichas e Tribunal devem usar a mesma origem. Mantenha o domínio autorizado no Firebase Authentication. A interface depende de internet para o SDK de autenticação e os módulos 3D.

## Importação e publicação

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
