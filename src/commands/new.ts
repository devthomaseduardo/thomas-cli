import { Command } from "commander";
import chalk from "chalk";
import fs from "node:fs";
import path from "node:path";
import { execa } from "execa";
import { PATHS } from "../config/paths.js";
import type { CommandContext } from "../types.js";

export const newCommand = new Command("new");

newCommand
  .description("Gerador de novos projetos a partir de templates pré-configurados");

// React Generator
newCommand
  .command("react [name]")
  .description("Criar um novo projeto React + Vite pré-configurado")
  .action(async (name?: string) => {
    const appName = name || "my-react-app";
    const targetDir = path.join(PATHS.PERSONAL, appName);

    console.log(chalk.cyan(`[INFO] Criando projeto React em: ${targetDir}`));

    if (fs.existsSync(targetDir)) {
      console.log(chalk.red(`[ERRO] O diretório '${targetDir}' já existe.`));
      return;
    }

    try {
      await execa("npm", ["create", "vite@latest", appName, "--", "--template", "react-ts"], {
        cwd: PATHS.PERSONAL,
        stdio: "inherit"
      });
      console.log(chalk.bold.green(`\n[OK] Projeto React ${appName} criado com sucesso!`));
    } catch (err: any) {
      console.log(chalk.red(`[ERRO] Falha ao criar app React: ${err.message}`));
    }
  });

// Fastify Generator
newCommand
  .command("fastify [name]")
  .description("Criar um novo projeto API Fastify + TypeScript")
  .action(async (name?: string) => {
    const appName = name || "my-fastify-api";
    const targetDir = path.join(PATHS.PERSONAL, appName);

    console.log(chalk.cyan(`[INFO] Criando projeto Fastify API em: ${targetDir}`));

    if (fs.existsSync(targetDir)) {
      console.log(chalk.red(`[ERRO] O diretório '${targetDir}' já existe.`));
      return;
    }

    fs.mkdirSync(path.join(targetDir, "src"), { recursive: true });

    const packageJson = {
      name: appName,
      version: "1.0.0",
      type: "module",
      scripts: {
        dev: "tsx watch src/server.ts",
        build: "tsc",
        start: "node dist/server.js"
      },
      dependencies: {
        fastify: "^5.0.0",
        dotenv: "^16.4.0"
      },
      devDependencies: {
        "@types/node": "^22.0.0",
        tsx: "^4.0.0",
        typescript: "^5.0.0"
      }
    };

    fs.writeFileSync(path.join(targetDir, "package.json"), JSON.stringify(packageJson, null, 2));

    const serverTs = `import Fastify from "fastify";

const app = Fastify({ logger: true });

app.get("/health", async () => {
  return { status: "ok", timestamp: new Date().toISOString() };
});

const start = async () => {
  try {
    await app.listen({ port: 3000, host: "0.0.0.0" });
    console.log("Server listening on http://localhost:3000");
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
`;

    fs.writeFileSync(path.join(targetDir, "src/server.ts"), serverTs);

    const tsConfig = {
      compilerOptions: {
        target: "ES2022",
        module: "NodeNext",
        moduleResolution: "NodeNext",
        outDir: "./dist",
        rootDir: "./src",
        strict: true,
        esModuleInterop: true
      }
    };

    fs.writeFileSync(path.join(targetDir, "tsconfig.json"), JSON.stringify(tsConfig, null, 2));

    console.log(chalk.bold.green(`\n[OK] Projeto Fastify API ${appName} gerado em: ${targetDir}`));
    console.log(chalk.gray(`\n  cd ${path.relative(process.cwd(), targetDir)}`));
    console.log(chalk.gray("  npm install"));
    console.log(chalk.gray("  npm run dev\n"));
  });

// Next.js Generator
newCommand
  .command("next [name]")
  .description("Criar um novo projeto Next.js com App Router e Tailwind")
  .action(async (name?: string) => {
    const appName = name || "my-next-app";
    console.log(chalk.cyan(`[INFO] Criando projeto Next.js em: ${path.join(PATHS.PERSONAL, appName)}`));

    try {
      await execa("npx", ["create-next-app@latest", appName, "--typescript", "--tailwind", "--eslint", "--app", "--src-dir", "--no-import-alias"], {
        cwd: PATHS.PERSONAL,
        stdio: "inherit"
      });
      console.log(chalk.bold.green(`\n[OK] Projeto Next.js ${appName} gerado com sucesso!`));
    } catch (err: any) {
      console.log(chalk.red(`[ERRO] Falha ao criar app Next.js: ${err.message}`));
    }
  });

// Prisma Generator
newCommand
  .command("prisma")
  .description("Inicializa o Prisma ORM e configura a conexão PostgreSQL no projeto atual")
  .action(async () => {
    console.log(chalk.cyan("[INFO] Inicializando Prisma ORM..."));

    try {
      await execa("npx", ["prisma", "init"], { stdio: "inherit" });
      console.log(chalk.bold.green("\n[OK] Prisma ORM inicializado com sucesso!"));
      console.log(chalk.gray("  Suba o PostgreSQL com 'thomas docker up' e edite seu arquivo .env\n"));
    } catch (err: any) {
      console.log(chalk.red(`[ERRO] Falha ao inicializar Prisma: ${err.message}`));
    }
  });

// Fullstack Monorepo Generator
newCommand
  .command("fullstack [name]")
  .description("Criar monorepo Full Stack (Frontend React/Next + Backend Fastify + Docker)")
  .action(async (name?: string) => {
    const appName = name || "my-fullstack-app";
    const targetDir = path.join(PATHS.PERSONAL, appName);

    console.log(chalk.cyan(`[INFO] Criando estrutura Monorepo Fullstack em: ${targetDir}`));

    if (fs.existsSync(targetDir)) {
      console.log(chalk.red(`[ERRO] O diretório '${targetDir}' já existe.`));
      return;
    }

    fs.mkdirSync(path.join(targetDir, "apps/frontend"), { recursive: true });
    fs.mkdirSync(path.join(targetDir, "apps/backend"), { recursive: true });

    const dockerCompose = `version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    container_name: ${appName}-postgres
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: ${appName}
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:
`;

    fs.writeFileSync(path.join(targetDir, "docker-compose.yml"), dockerCompose);

    console.log(chalk.bold.green(`\n[OK] Monorepo ${appName} estruturado em: ${targetDir}`));
    console.log(chalk.gray(`\n  cd ${path.relative(process.cwd(), targetDir)}`));
    console.log(chalk.gray("  docker compose up -d\n"));
  });

export function registerNew(program: Command, _ctx: CommandContext): void {
  program.addCommand(newCommand);
}
