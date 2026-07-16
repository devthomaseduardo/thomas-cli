import type { Command } from "commander";
import type { CommandContext } from "../types.js";
import { expandPath } from "../config/paths.js";
import { log } from "../lib/logger.js";
import { run } from "../lib/run.js";

/**
 * Thin port of original `new react <name>`.
 * Creates under workspace personal root (from config).
 */
export function registerNew(program: Command, ctx: CommandContext): void {
  program
    .command("new")
    .argument("<type>", "tipo de projeto (react)")
    .argument("<name>", "nome do projeto")
    .description("Cria novo projeto")
    .action(async (type: string, name: string) => {
      if (type !== "react") {
        log.err("Tipo inválido.");
        log.info("Use: thomas new react nome-do-projeto");
        process.exitCode = 2;
        return;
      }

      const personalRoot =
        ctx.config.roots.find((r) => r.endsWith("/personal")) ??
        expandPath("~/workspace/personal");
      const targetDir = `${personalRoot}/${name}`;

      log.step(`Criando projeto React: ${name}`);

      await run("mkdir", ["-p", targetDir], { opts: ctx.opts });

      const uid = process.getuid?.();
      const gid = process.getgid?.();
      const userArgs =
        uid !== undefined && gid !== undefined
          ? ["-u", `${uid}:${gid}`]
          : [];

      await run(
        "docker",
        [
          "run",
          "--rm",
          ...userArgs,
          "-v",
          `${targetDir}:/app`,
          "-w",
          "/app",
          "node:22-alpine",
          "sh",
          "-c",
          "npm create vite@latest . -- --template react-ts && npm install",
        ],
        { opts: ctx.opts },
      );

      await run(
        "bash",
        [
          "-lc",
          `cat > "${targetDir}/Dockerfile" <<'EOF'
FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
EOF`,
        ],
        { opts: ctx.opts },
      );

      await run(
        "bash",
        [
          "-lc",
          `cat > "${targetDir}/docker-compose.yml" <<'EOF'
services:
  web:
    build: .
    container_name: ${name}
    restart: unless-stopped
    ports:
      - "5173:5173"
    volumes:
      - .:/app
      - /app/node_modules
EOF`,
        ],
        { opts: ctx.opts },
      );

      await run(
        "bash",
        [
          "-lc",
          `cat > "${targetDir}/.dockerignore" <<'EOF'
node_modules
dist
.git
EOF`,
        ],
        { opts: ctx.opts },
      );

      log.ok("Projeto criado com sucesso.");
      log.info("");
      log.info(`cd ${targetDir}`);
      log.info("docker compose up -d --build");
    });
}
