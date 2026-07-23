import { Command } from "commander";
import chalk from "chalk";
import fs from "node:fs";
import path from "node:path";

export const envCommand = new Command("env");

envCommand
  .description("Gerencia e compara variáveis de ambiente (.env)");

envCommand
  .command("check")
  .description("Compara o arquivo .env com .env.example para encontrar chaves ausentes")
  .action(() => {
    const cwd = process.cwd();
    const envPath = path.join(cwd, ".env");
    const examplePath = path.join(cwd, ".env.example");

    console.log(chalk.bold.cyan("\n--- Verificação de Variáveis de Ambiente (.env) ---"));

    if (!fs.existsSync(examplePath)) {
      console.log(chalk.yellow("  [AVISO] Arquivo .env.example não foi encontrado no diretório atual."));
      return;
    }

    if (!fs.existsSync(envPath)) {
      console.log(chalk.red("  [ERRO] Arquivo .env não existe neste projeto!"));
      return;
    }

    const parseEnvKeys = (filePath: string) => {
      const content = fs.readFileSync(filePath, "utf-8");
      return content
        .split("\n")
        .map((line) => (line.split("=")[0] || "").trim())
        .filter(Boolean);
    };

    const envKeys = new Set(parseEnvKeys(envPath));
    const exampleKeys = parseEnvKeys(examplePath);

    const missingKeys = exampleKeys.filter((key) => !envKeys.has(key));

    if (missingKeys.length > 0) {
      console.log(chalk.red(`\n  [ERRO] Encontrada(s) ${missingKeys.length} chave(s) ausente(s) no arquivo .env:`));
      missingKeys.forEach((key) => console.log(chalk.yellow(`    - ${key}`)));
    } else {
      console.log(chalk.green("  [OK] Todas as chaves declaradas em .env.example estão presentes no seu .env."));
    }
    console.log("\n");
  });

envCommand
  .command("backup")
  .description("Cria um backup seguro do arquivo .env atual")
  .action(() => {
    const cwd = process.cwd();
    const envPath = path.join(cwd, ".env");

    if (!fs.existsSync(envPath)) {
      console.log(chalk.red("[ERRO] Arquivo .env não encontrado no diretório atual."));
      return;
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backupPath = path.join(cwd, `.env.backup_${timestamp}`);

    fs.copyFileSync(envPath, backupPath);
    console.log(chalk.green(`[OK] Backup das variáveis .env gerado em: ${path.basename(backupPath)}`));
  });
