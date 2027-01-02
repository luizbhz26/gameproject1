#!/bin/sh
# Confere as skills com o validador de referência do formato (agentskills/agentskills).
ls -d .claude/skills/*/ | xargs -P4 -I{} uvx -q --from "git+https://github.com/agentskills/agentskills@83021e2#subdirectory=skills-ref" skills-ref validate {} >/dev/null && echo "skills válidas"
