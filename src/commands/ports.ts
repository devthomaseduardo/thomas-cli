import { Command } from "commander";
import chalk from "chalk";
import { execa } from "execa";

export const portsCommand = new Command("ports");

portsCommand
  .description("Gerencia e inspeciona portas em uso na workstation")
  .action(async () => {
    console.log(chalk.bold.cyan("\n--- Portas em Uso na Workstation ---"));

    try {
      // Execute ss to get listening TCP sockets
      const { stdout } = await execa("ss", ["-tulpn"]);
      const lines = stdout.split("\n");

      console.log(chalk.gray("\n  Estado     Endereço Local:Porta       Processo"));
      console.log(chalk.gray("  -------------------------------------------------------------"));

      let count = 0;
      for (const line of lines.slice(1)) {
        if (!line.trim() || !line.includes("LISTEN")) continue;
        
        // Extract IP:Port and process info
        const parts = line.split(/\s+/);
        const localAddress = parts[4] || "";
        const procInfo = parts.slice(6).join(" ") || "Desconhecido";

        console.log(`  ${chalk.green("LISTEN")}     ${chalk.yellow(localAddress.padEnd(25))}  ${chalk.cyan(procInfo)}`);
        count++;
      }

      if (count === 0) {
        console.log(chalk.yellow("  Nenhuma porta TCP em estado LISTEN encontrada."));
      }

      console.log(chalk.gray("\nPara encerrar um processo em uma porta travada, use:"));
      console.log(chalk.yellow("  thomas ports kill <porta>\n"));
    } catch (err: any) {
      console.log(chalk.red(`[ERRO] Falha ao listar portas: ${err.message}`));
    }
  });

portsCommand
  .command("kill <port>")
  .description("Mata o processo rodando na porta especificada")
  .action(async (port: string) => {
    console.log(chalk.yellow(`[INFO] Encerrando processo na porta ${port}...`));
    try {
      await execa("fuser", ["-k", `${port}/tcp`]);
      console.log(chalk.green(`[OK] Processo na porta ${port} encerrado com sucesso!`));
    } catch {
      try {
        await execa("npx", ["kill-port", port]);
        console.log(chalk.green(`[OK] Processo na porta ${port} encerrado com sucesso!`));
      } catch (err: any) {
        console.log(chalk.red(`[ERRO] Não foi possível encerrar a porta ${port}: ${err.message}`));
      }
    }
  });
