# 🎭 Danganronpa: Shattered Reverie

Plataforma de **fichas e gestão de RPG de mesa** com estética inspirada em *Danganronpa* (preto e branco, com Monokumas ao fundo). Login com Google, fichas salvas no Firestore e atualização em tempo real, **sem servidor próprio**: só HTML, CSS, JavaScript e Firebase.

> **Primeiro uso:** siga o guia **[docs/FIREBASE.md](docs/FIREBASE.md)** (criar o projeto, ativar Google + Firestore, colar as chaves em `js/firebase/config.js` e publicar `firestore.rules`). Enquanto as chaves não forem coladas, o site mostra "Configure o Firebase".

## Recursos

| Área | O que faz |
|---|---|
| **Login** | Google (Firebase Authentication), sessão mantida entre visitas, UID único por pessoa |
| **ID Card** | Uma ficha por jogador: foto, Ultimate, Status de Vida, hexágono de atributos (CRI, MAN, COM, PER, INT, PRE), barras animadas e perícias com rolagem de D20 |
| **Salvamento** | Automático a cada alteração; ao abrir o site os dados carregam sozinhos |
| **Tempo real** | Mudanças aparecem para os outros sem recarregar a página |
| **Permissões** | Fichas privadas por padrão, compartilhadas pelo criador com UIDs específicos; campanhas aparecem só para o Mestre criador e convidados |
| **Abas da ficha** | Confronto, Talentos, Evidências, Itens, Amizade, Argumentos, Tribunal e Perfil |
| **Amizade** | Até 10 corações; habilidades no mesmo nível são opções A/B; o Mestre libera ou recusa; perder corações perde a habilidade |
| **Efeitos automáticos** | Ultimate e habilidades de amizade aplicam ± status, ± atributos, perícias, itens e talentos da Biblioteca, e desfazem ao perder |
| **Campanhas** | Capa, jogadores, combates, Escudo do Mestre (notas privadas) e **Log** agrupado com filtros (só Mestre) |
| **Tribunal 3D** | Aplicação independente em `tribunal.html`: sala WebGL feita com React Three Fiber, palco circular, bancadas, painéis, luz dinâmica, piso refletivo, bloom e sprites billboard; debate e votação usam a mesma sala do Firestore |

## Estrutura

```
index.html            página única
tribunal.html         aplicação separada do Tribunal 3D
css/                  base.css · theme.css · components.css
css/tribunal.css      tema próprio da aplicação Tribunal
js/                   app (scripts clássicos, na ordem do index.html)
  utils.js data.js state.js ui-ficha.js ui-campaign.js pages.js render.js actions.js background.js
  bridge.js           ponte entre o app e o Firebase (window.AC)
  main.js             inicialização
  tribunal-links.js   links de abertura da sala em página separada
  tribunal-app.js     aplicação React Three Fiber do Tribunal
js/firebase/          módulos ES (Firebase)
  config.js           ← chaves do seu projeto
  firebase.js         inicialização (App, Auth, Firestore)
  auth.js             login Google e verificação do Mestre
  mapper.js           ficha ⇄ documentos do Firestore
  database.js         usuário, tempo real e salvamento automático
  app.js              liga tudo
firestore.rules       regras de segurança
firebase.json         configuração opcional (Hosting/regras)
assets/monokuma.png   imagem do fundo
docs/                 FIREBASE.md (guia) · ROADMAP.md
```

O `tribunal.html` carrega versões fixadas de React, Three.js, React Three Fiber, Drei e postprocessing por um import map ESM; a página das fichas continua independente. O Tribunal precisa de conexão com a internet para carregar essas bibliotecas.

## Como rodar

- **Publicado:** GitHub Pages (branch `main`) ou Firebase Hosting.
- **Local:** `python3 -m http.server` e abra `http://localhost:8000` (módulos ES não funcionam por `file://`).

## Limitações

- Regras do tipo "só o Mestre adiciona perícia" ou "só o Mestre libera a amizade" são da interface; as regras do Firestore garantem dono/Mestre, segredos, Ultimate e habilidades de amizade. Detalhes em [docs/FIREBASE.md](docs/FIREBASE.md#limites-e-cuidados).
- Projeto de fãs, sem afiliação com os criadores de Danganronpa.

## Licença

MIT. Veja [LICENSE](LICENSE).
