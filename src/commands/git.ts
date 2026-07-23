import { Command } from "commander";
import chalk from "chalk";
import { execa } from "execa";
import fs from "node:fs";
import path from "node:path";
import { PATHS } from "../config/paths.js";

export const gitCommand = new Command("git");

gitCommand
  .description("Utilitários e automações de Git para a workstation");

gitCommand
  .command("sync")
  .description("Executa git fetch & git status em todos os repositórios do workspace")
  .action(async () => {
    console.log(chalk.bold.cyan("\n--- Sincronizando repositórios Git no Workspace ---"));

    if (!fs.existsSync(PATHS.WORKSPACE)) {
      console.log(chalk.red(`[ERRO] Diretório ${PATHS.WORKSPACE} não existe.`));
      return;
    }

    const checkGitRepo = async (dirPath: string) => {
      try {
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name.startsWith(".") || entry.name === "node_modules") continue;

          const fullPath = path.join(dirPath, entry.name);
          if (entry.isDirectory()) {
            if (fs.existsSync(path.join(fullPath, ".git"))) {
              const repoName = path.relative(PATHS.WORKSPACE, fullPath);
              console.log(chalk.bold(`\n[REPO] ${repoName}`));

              try {
                await execa("git", ["fetch"], { cwd: fullPath });
                const { stdout: status } = await execa("git", ["status", "-s"], { cwd: fullPath });
                if (status.trim()) {
                  console.log(chalk.yellow("  Modificações pendentes:"));
                  console.log(chalk.gray(status.trim()));
                } else {
                  console.log(chalk.green("  [OK] Repositório limpo e atualizado."));
                }
              } catch (e: any) {
                console.log(chalk.red(`  [ERRO] Falha no repositório: ${e.message}`));
              }
            } else {
              await checkGitRepo(fullPath);
            }
          }
        }
      } catch {}
    };

    await checkGitRepo(PATHS.WORKSPACE);
    console.log("\n");
  });

gitCommand
  .command("clean-branches")
  .description("Remove branches locais já fundidas (merged) com a branch principal")
  .action(async () => {
    console.log(chalk.yellow("[INFO] Removendo branches locais fundidas..."));
    try {
      const { stdout } = await execa("git", ["branch", "--merged"]);
      const branches = stdout
        .split("\n")
        .map((b) => b.trim())
        .filter((b) => b && !b.startsWith("*") && b !== "main" && b !== "master" && b !== "develop");

      if (branches.length === 0) {
        console.log(chalk.green("[OK] Nenhuma branch obsoleta para remover."));
        return;
      }

      for (const branch of branches) {
        await execa("git", ["branch", "-d", branch]);
        console.log(chalk.green(`  [OK] Branch '${branch}' removida.`));
      }
    } catch (err: any) {
      console.log(chalk.red(`[ERRO] Falha ao limpar branches: ${err.message}`));
    }
  });

gitCommand
  .command("save [message]")
  .description("Faz git add, git commit e git push em um único passo")
  .action(async (message?: string) => {
    const commitMsg = message || "update: commit automático via thomas cli";
    console.log(chalk.cyan(`[INFO] Salvando alterações com a mensagem: "${commitMsg}"...`));

    try {
      await execa("git", ["add", "."]);
      await execa("git", ["commit", "-m", commitMsg]);
      await execa("git", ["push"]);
      console.log(chalk.bold.green("[OK] Alterações salvas e enviadas com sucesso!"));
    } catch (err: any) {
      console.log(chalk.red(`[ERRO] Falha ao executar git save: ${err.message}`));
    }
  });
