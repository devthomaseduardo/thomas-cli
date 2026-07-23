import { Command } from "commander";
import chalk from "chalk";
import { execa } from "execa";
import type { CommandContext } from "../types.js";

export const cleanCommand = new Command("clean");

cleanCommand
  .description("Executa limpeza segura do ambiente (Docker system prune, caches, etc.)")
  .action(async () => {
    console.log(chalk.yellow("[INFO] Iniciando limpeza segura do ambiente..."));

    // Docker prune
    try {
      console.log(chalk.cyan("\n[1/2] Limpando recursos não utilizados do Docker..."));
      const { stdout } = await execa("docker", ["system", "prune", "-f"]);
      console.log(chalk.gray(stdout));
      console.log(chalk.green("[OK] Limpeza Docker concluída."));
    } catch (err: any) {
      console.log(chalk.red(`[ERRO] Docker indisponível ou erro na limpeza: ${err.message}`));
    }

    // NPM Cache verify / clean safe
    try {
      console.log(chalk.cyan("\n[2/2] Verificando integridade do cache NPM..."));
      await execa("npm", ["cache", "verify"], { stdio: "ignore" });
      console.log(chalk.green("[OK] Cache do NPM otimizado."));
    } catch {
      console.log(chalk.gray("[INFO] Etapa NPM ignorada."));
    }

    console.log(chalk.bold.green("\n[OK] Limpeza do ambiente concluída com sucesso!"));
  });

export function registerClean(program: Command, _ctx: CommandContext): void {
  program.addCommand(cleanCommand);
}
