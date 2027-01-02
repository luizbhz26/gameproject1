# Cinzas de Vhar

For any game-development task, load the `router` skill first and follow the skill it points to.

As skills em `.claude/skills` vêm de https://github.com/gamedev-skills/awesome-gamedev-agent-skills (commit 1963ef1, Apache-2.0).

As skills `ponytail*` vêm de https://github.com/DietrichGebert/ponytail (commit c018488, MIT), só os textos, sem os hooks do plugin.

`npm run graph` gera o mapa do código em `graphify-out/` com o graphify (https://github.com/Graphify-Labs/graphify), só com código, sem rede nem chave. Depois: `uvx --from graphifyy==0.9.140 graphify explain <nome>`, `path <a> <b>` ou `query "<pergunta>"`.

`npm run skills` confere todas as skills com o validador de https://github.com/agentskills/agentskills.
