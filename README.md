# Cinzas de Vhar

RPG idle de navegador em fantasia sombria. Um grupo de até quatro heróis luta sozinho; você sobe níveis, escolhe juramentos e monta as árvores de talentos. O progresso continua com o jogo fechado (até 8 horas) e fica salvo no navegador.

## Rodar

```sh
npm install
npm run dev      # jogo em http://localhost:5173
npm test         # testes da simulação
npm run build    # versão final em dist/
```

Com `npm run dev` ligado, `/dev/arte.html` mostra todos os personagens, `/dev/arte.html?cenas` os cenários e `/dev/zoom.html?ids=knight,bossKing` as poses ampliadas.

## Organização

| Arquivo | Função |
|---|---|
| `src/data.ts` | Heróis, talentos, habilidades, inimigos, zonas e balanceamento. É aqui que se cria conteúdo. |
| `src/engine.ts` | Simulação do combate e ações do jogador. Não depende de tela nem de relógio. |
| `src/describe.ts` | Gera os textos das habilidades a partir dos dados. |
| `src/save.ts` | Leitura e validação do save. |
| `src/art/` | Pixel art gerada por código: rasterizador (`pix`), volumes e luz (`body`), personagens (`figures`) e cenários (`scenery`). |
| `src/view/` | Palco em PixiJS: paralaxe, névoa, partículas, efeitos e animação. |
| `src/main.ts`, `src/tree.ts` | Interface em HTML: fichas, talentos e avisos. |

`PACE=1 npm test` imprime a fase alcançada por um jogador ativo ao longo de 2 horas, útil ao mexer no balanceamento.
