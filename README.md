# Cinzas de Vhar

RPG idle de navegador em fantasia sombria. Um grupo de até quatro heróis luta sozinho; você sobe níveis, escolhe um de três juramentos por herói, ascende à classe final, e equipa itens de cinco raridades e conjuntos de classe, que mudam a aparência de quem os usa. São oito zonas e oitenta fases antes do segundo ciclo. O progresso continua com o jogo fechado (até 8 horas) e fica salvo no navegador.

## Rodar

```sh
npm install
npm run dev      # jogo em http://localhost:5173
npm test         # testes da simulação
npm run build    # versão final em dist/
```

Com `npm run dev` ligado, `/dev/arte.html` mostra todos os personagens, `/dev/arte.html?cenas&ciclo=2` os cenários, `/dev/efeitos.html` os efeitos, `/dev/som.html` toca cada som, `/dev/zoom.html` amplia personagens e `/dev/custo.html` mede quanto cada um custa e `/dev/zoom.html?ids=knight,bossKing` as poses ampliadas (com `&itens`, um herói em cada raridade).

## Miniatura de desktop

`desktop/` é um app Electron com o mesmo jogo: uma faixa transparente, sempre visível acima da barra de tarefas, e o jogo completo numa janela comum. Só uma das duas existe por vez, para nunca haver dois jogos gravando o mesmo progresso.

```sh
npm install && cd desktop && npm install
npm start                                     # compila e abre
npm run pack -- --platform=win32 --arch=x64   # pacote em desktop/out/
```

O progresso do app é separado do navegador; "Levar progresso", no rodapé do jogo completo, copia de um para o outro. A faixa também abre no navegador, sem os recursos de janela, em `/?mini`.

## Ordens e proteção do progresso

As ordens do grupo (`src/orders.ts`) ligam três automatismos: subir níveis após cada vitória, tentar de novo 5 minutos depois de cair e juntar cinzas no último chefe vencido. Só valem quando o grupo parou por derrota; quem mandou parar é obedecido.

O save fica no `localStorage`. Só uma aba por vez é dona dele (a última aberta), um save ilegível nunca é apagado sem o jogador escolher, e até cinco cópias de segurança ficam guardadas no mesmo lugar.

## Renascimento

Depois de derrotar Azgaroth (fase 40), o grupo pode renascer: fase, níveis, cinzas e talentos voltam ao começo em troca de almas, gastas em melhorias permanentes (`src/legacy.ts`, janela em `src/shrine.ts`). Heróis, itens, fragmentos e memórias ficam, e os talentos antigos são reaprendidos sozinhos.

## Organização

| Arquivo | Função |
|---|---|
| `src/data.ts` | Heróis, talentos, habilidades, inimigos, zonas e balanceamento. É aqui que se cria conteúdo. |
| `src/engine.ts` | Simulação do combate e ações do jogador. Não depende de tela nem de relógio. |
| `src/lore.ts` | Histórias de heróis, inimigos e chefes, e os elos entre heróis. |
| `src/gear.ts` | Itens: raridades, atributos, lendários, chances de queda e aprimoramento. |
| `src/sets.ts` | Conjuntos de classe: três por herói, com bônus de duas e três peças. |
| `src/describe.ts` | Gera os textos das habilidades a partir dos dados. |
| `src/orders.ts` | Botões das ordens do grupo. |
| `src/mini.ts` | Faixa de desktop: poucos botões e a ponte com o app. |
| `src/save.ts` | Leitura e validação do save. |
| `src/art/` | Pixel art gerada por código: rasterizador (`pix`), volumes e luz (`body`), personagens (`figures`, `looks`, `rig`, `heads`, `arms`, `wear`), golpes, gestos e quedas (`moves`), aparência dos equipamentos (`dress`), ícones (`icons`) e cenários (`scenery`, `depths`, `pieces`, `backdrops`). |
| `src/view/` | Palco em PixiJS: paralaxe e animação (`stage`), entrada dos chefes (`entrances`), vida do cenário (`ambience`), efeitos de combate (`effects`, `ink`), névoa e chuva (`shaders`), água do chão com reflexo ao vivo, ondas e anéis (`water`), luz e acabamento (`light`), letras (`letters`). Em `src/art`, `body` traz os materiais e texturas, `variants` sorteia a aparência de cada inimigo comum. |
| `src/audio/` | Som gerado por código: amostras calculadas (`samples`), partitura (`score`), músicos em Web Audio (`band`), volumes e cena sonora (`sound`). |
| `src/main.ts`, `src/tree.ts`, `src/arsenal.ts`, `src/codex.ts`, `src/mixer.ts` | Interface em HTML: fichas, talentos, arsenal, escolha de fase e avisos. |

`PACE=1 npm test` imprime a fase alcançada e as derrotas por zona de um jogador ativo ao longo de 2 horas, útil ao mexer no balanceamento.
