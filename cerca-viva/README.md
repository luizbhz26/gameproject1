# Cerca Viva

Idle de sobrevivência em pixel art. Um grupo de busca segue por uma BR tomada por zumbis, em trechos sorteados, enquanto o acampamento num posto de gasolina planta, conserta a cerca e resiste a invasões. O mar fica no quilômetro 50; depois dele a estrada não acaba.

```sh
npm install
npm run dev       # http://localhost:5173
npm test          # testes da simulação
npm run build     # dist/index.html, um arquivo só, abre com dois cliques
HOURS=8 npm run balance   # ritmo de um jogador ativo, em segundos
npm run graph     # mapa do código em graphify-out/ (graphify)
npm run skills    # valida as skills do repositório (agentskills)
```

Com `npm run dev` ligado, `/dev/arte.html` mostra os personagens e `/dev/cenas.html` os cenários.

| Arquivo | Função |
|---|---|
| `src/data.ts` | Conteúdo e números: gente, armas, inimigos, lugares, obras, falas do rádio |
| `src/gen.ts` | Sorteio de trechos, estranhos, vizinhos e armas; a mesma semente dá a mesma estrada |
| `src/battle.ts` | Combate, o mesmo na estrada e na cerca |
| `src/engine.ts` | Acampamento, viagem, invasões, ações do jogador e tempo fora (até 8 horas) |
| `src/art/` | Pixel art por código: personagens (`figures`) e cenários (`scene`) |
| `src/view.ts` | Palco animado; só lê o estado |
| `src/post.ts` | Luz em WebGL: brilho, poças, raios de sol, névoa e cor; sem WebGL o jogo cai no Canvas 2D |
| `src/audio.ts` | Sons calculados na hora |
| `src/main.ts` | Interface e laço do jogo |
| `src/save.ts` | Progresso no navegador e código para levar a outro aparelho |
