#!/usr/bin/env node

import { Command } from "commander";
import chalk from "chalk";
import { execa } from "execa";

const program = new Command();

const HOME = process.env.HOME;
const INFRA_DIR = `${HOME}/workspace/docker-base/infrastructure`;
const PERSONAL_DIR = `${HOME}/workspace/personal`;

async function run(command: string, args: string[] = [], cwd?: string) {
  await execa(command, args, {
    cwd,
    stdio: "inherit",
  });
}

program
  .name("thomas")
  .description("Thomas Workstation CLI")
  .version("1.0.0");

program.command("up").description("Sobe infraestrutura Docker").action(async () => {
  console.log(chalk.green("Subindo infraestrutura..."));
  await run("docker", ["compose", "up", "-d"], INFRA_DIR);
});

program.command("down").description("Derruba infraestrutura Docker").action(async () => {
  console.log(chalk.yellow("Derrubando infraestrutura..."));
  await run("docker", ["compose", "down"], INFRA_DIR);
});

program.command("restart").description("Reinicia infraestrutura Docker").action(async () => {
  console.log(chalk.yellow("Reiniciando infraestrutura..."));
  await run("docker", ["compose", "restart"], INFRA_DIR);
});

program.command("ps").description("Lista containers").action(async () => {
  await run("docker", ["ps"]);
});

program.command("logs").description("Mostra logs da infraestrutura").action(async () => {
  await run("docker", ["compose", "logs", "-f"], INFRA_DIR);
});

program.command("doctor").description("Diagnostica a workstation").action(async () => {
  console.log(chalk.cyan("Thomas Workstation Doctor"));
  console.log("");

  await run("docker", ["--version"]);
  await run("docker", ["compose", "version"]);

  console.log("");
  await run("docker", ["ps"]);

  console.log("");
  await run("df", ["-h", "/"]);

  console.log("");
  await run("free", ["-h"]);
});

program.command("mem").description("Mostra memória e processos pesados").action(async () => {
  console.log(chalk.cyan("Memória"));
  await run("free", ["-h"]);

  console.log(chalk.cyan("\nProcessos mais pesados"));
  await run("bash", ["-lc", "ps aux --sort=-%mem | head -15"]);
});

program.command("clean").description("Limpeza segura").action(async () => {
  console.log(chalk.yellow("Limpando caches seguros..."));

  await run("bash", [
    "-lc",
    `
npm cache clean --force 2>/dev/null || true
yarn cache clean 2>/dev/null || true
pnpm store prune 2>/dev/null || true
docker container prune -f
docker image prune -f
docker builder prune -f
echo "Limpeza segura concluída."
`,
  ]);
});

program
  .command("new")
  .argument("<type>")
  .argument("<name>")
  .description("Cria novo projeto")
  .action(async (type, name) => {
    if (type !== "react") {
      console.log(chalk.red("Tipo inválido."));
      console.log(chalk.cyan("Use: npm run dev -- new react nome-do-projeto"));
      return;
    }

    const targetDir = `${PERSONAL_DIR}/${name}`;

    console.log(chalk.green(`Criando projeto React: ${name}`));

    await run("mkdir", ["-p", targetDir]);

    await run("docker", [
      "run",
      "--rm",
      "-u",
      `${process.getuid?.()}:${process.getgid?.()}`,
      "-v",
      `${targetDir}:/app`,
      "-w",
      "/app",
      "node:22-alpine",
      "sh",
      "-c",
      "npm create vite@latest . -- --template react-ts && npm install",
    ]);

    await run("bash", [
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
    ]);

    await run("bash", [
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
    ]);

    await run("bash", [
      "-lc",
      `cat > "${targetDir}/.dockerignore" <<'EOF'
node_modules
dist
.git
EOF`,
    ]);

    console.log(chalk.green("Projeto criado com sucesso."));
    console.log("");
    console.log(chalk.cyan(`cd ~/workspace/personal/${name}`));
    console.log(chalk.cyan("docker compose up -d --build"));
  });

program.parse();