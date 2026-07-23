import { Command } from "commander";
import chalk from "chalk";
import { execa } from "execa";
import fs from "node:fs";
import { PATHS } from "../config/paths.js";
import type { CommandContext } from "../types.js";

export const diagnoseCommand = new Command("diagnose");

diagnoseCommand
  .description("Executa diagnóstico completo da workstation")
  .action(async () => {
    console.log(chalk.bold.cyan("\n--- Diagnóstico da Thomas Workstation ---"));

    const checkTool = async (name: string, command: string, args: string[]) => {
      try {
        const { stdout } = await execa(command, args);
        const firstLine = stdout.trim().split("\n")[0];
        console.log(`  [OK] ${chalk.bold(name)}: ${chalk.green(firstLine)}`);
        return true;
      } catch {
        console.log(`  [ERRO] ${chalk.bold(name)}: ${chalk.red("Não instalado ou indisponível")}`);
        return false;
      }
    };

    console.log(chalk.bold("\nFerramentas do Sistema:"));
    await checkTool("Node.js", "node", ["-v"]);
    await checkTool("NPM", "npm", ["-v"]);
    await checkTool("Git", "git", ["--version"]);
    await checkTool("Docker", "docker", ["--version"]);
    await checkTool("Docker Compose", "docker", ["compose", "version"]);

    console.log(chalk.bold("\nEstrutura de Diretórios do Workspace:"));
    const checkDir = (label: string, dirPath: string) => {
      if (fs.existsSync(dirPath)) {
        console.log(`  [OK] ${label}: ${chalk.green(dirPath)}`);
      } else {
        console.log(`  [AVISO] ${label}: ${chalk.yellow("Diretório não encontrado (" + dirPath + ")")}`);
      }
    };

    checkDir("Workspace Principal", PATHS.WORKSPACE);
    checkDir("Workspace Personal", PATHS.PERSONAL);
    checkDir("Infraestrutura Docker", PATHS.INFRA);

    console.log(chalk.bold.green("\nDiagnóstico finalizado com sucesso!\n"));
  });

export function registerDiagnose(program: Command, _ctx: CommandContext): void {
  program.addCommand(diagnoseCommand);
}
