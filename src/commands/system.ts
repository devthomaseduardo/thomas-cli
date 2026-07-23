import { Command } from "commander";
import chalk from "chalk";
import os from "node:os";
import { execa } from "execa";
import type { CommandContext } from "../types.js";

export const systemCommand = new Command("system");

systemCommand
  .description("Exibe informações do sistema, RAM, disco e Docker")
  .action(async () => {
    console.log(chalk.bold.cyan("\n--- Diagnóstico do Sistema ---"));

    // Host & OS Info
    console.log(chalk.bold("\nMáquina:"));
    console.log(`  OS: ${chalk.green(os.type())} ${os.release()} (${os.arch()})`);
    console.log(`  Hostname: ${chalk.green(os.hostname())}`);
    const cpus = os.cpus();
    console.log(`  CPU: ${chalk.green(cpus[0]?.model || "N/A")} (${cpus.length} cores)`);
    const uptimeHours = (os.uptime() / 3600).toFixed(2);
    console.log(`  Uptime: ${chalk.green(uptimeHours + " hrs")}`);

    // RAM Info
    const totalMemGB = (os.totalmem() / (1024 * 1024 * 1024)).toFixed(2);
    const freeMemGB = (os.freemem() / (1024 * 1024 * 1024)).toFixed(2);
    const usedMemGB = ((os.totalmem() - os.freemem()) / (1024 * 1024 * 1024)).toFixed(2);
    const memUsagePercent = (((os.totalmem() - os.freemem()) / os.totalmem()) * 100).toFixed(1);

    console.log(chalk.bold("\nMemória RAM:"));
    console.log(`  Total: ${chalk.yellow(totalMemGB + " GB")}`);
    console.log(`  Usada: ${chalk.red(usedMemGB + " GB")} (${memUsagePercent}%)`);
    console.log(`  Livre: ${chalk.green(freeMemGB + " GB")}`);

    // Disk Usage
    console.log(chalk.bold("\nDisco:"));
    try {
      const { stdout: dfOut } = await execa("df", ["-h", "/"]);
      const lines = dfOut.split("\n");
      if (lines[1]) {
        console.log(`  ${lines[1]}`);
      }
    } catch {
      console.log(`  ${chalk.gray("Não foi possível ler uso de disco.")}`);
    }

    // Docker Status
    console.log(chalk.bold("\nDocker:"));
    try {
      const { stdout: dockerPs } = await execa("docker", ["ps", "--format", "{{.Names}} ({{.Status}})"]);
      const containers = dockerPs.trim().split("\n").filter(Boolean);
      if (containers.length > 0) {
        console.log(chalk.green(`  Status: Em execução (${containers.length} container(s) ativo(s))`));
        containers.forEach((c) => console.log(`  - ${c}`));
      } else {
        console.log(chalk.yellow("  Status: Ativo (Nenhum container rodando)"));
      }
    } catch {
      console.log(chalk.red("  Status: Inativo ou sem permissão para acessar o Docker"));
    }

    console.log("\n");
  });

export function registerSystem(program: Command, _ctx: CommandContext): void {
  program.addCommand(systemCommand);
}
