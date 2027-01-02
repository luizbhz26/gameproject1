#!/bin/sh
# Confere as skills do repositório com o validador de referência do formato (agentskills/agentskills).
cd "$(dirname "$0")/../.."
ls -d .claude/skills/*/ >/dev/null 2>&1 || { echo "nenhuma skill em .claude/skills nesta branch"; exit 0; }
ls -d .claude/skills/*/ | xargs -P4 -I{} uvx -q --from "git+https://github.com/agentskills/agentskills@83021e2#subdirectory=skills-ref" skills-ref validate {} >/dev/null && echo "skills válidas"
