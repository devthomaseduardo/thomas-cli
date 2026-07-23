import { Command } from "commander";
import chalk from "chalk";
import fs from "node:fs";
import path from "node:path";
import { PATHS } from "../config/paths.js";

export const workspaceCommand = new Command("workspace");

workspaceCommand
  .description("Gerencia e lista os projetos do workspace")
  .action(async () => {
    console.log(chalk.bold.cyan("\n--- Projetos no Workspace ---"));

    if (!fs.existsSync(PATHS.WORKSPACE)) {
      console.log(chalk.red(`[ERRO] Diretório do workspace não encontrado: ${PATHS.WORKSPACE}`));
      return;
    }

    const scanDir = (dirPath: string, depth = 1) => {
      try {
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name.startsWith(".") || entry.name === "node_modules") continue;

          const fullPath = path.join(dirPath, entry.name);
          const relativePath = path.relative(PATHS.WORKSPACE, fullPath);

          if (entry.isDirectory()) {
            const hasGit = fs.existsSync(path.join(fullPath, ".git"));
            const hasPackageJson = fs.existsSync(path.join(fullPath, "package.json"));
            const typeInfo = [];

            if (hasGit) typeInfo.push(chalk.blue("git"));
            if (hasPackageJson) typeInfo.push(chalk.green("node"));

            const badge = typeInfo.length > 0 ? ` [${typeInfo.join(", ")}]` : "";
            console.log(`  ${"  ".repeat(depth - 1)}- ${chalk.bold(relativePath)}${badge}`);

            if (depth < 2) {
              scanDir(fullPath, depth + 1);
            }
          }
        }
      } catch (err: any) {
        console.log(chalk.gray(`  Erro ao ler ${dirPath}: ${err.message}`));
      }
    };

    scanDir(PATHS.WORKSPACE);
    console.log("\n");
  });
