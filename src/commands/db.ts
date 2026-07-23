import { Command } from "commander";
import chalk from "chalk";
import { execa } from "execa";
import fs from "node:fs";
import path from "node:path";

export const dbCommand = new Command("db");

dbCommand
  .description("Gerencia utilitários e backups de bancos de dados Docker");

dbCommand
  .command("status")
  .description("Exibe os bancos de dados em execução no Docker")
  .action(async () => {
    console.log(chalk.bold.cyan("\n--- Status dos Bancos de Dados (Docker) ---"));
    try {
      const { stdout } = await execa("docker", [
        "ps",
        "--filter",
        "name=postgres",
        "--filter",
        "name=mysql",
        "--filter",
        "name=mongo",
        "--filter",
        "name=redis",
        "--format",
        "{{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}"
      ]);

      const lines = stdout.trim().split("\n").filter(Boolean);
      if (lines.length === 0) {
        console.log(chalk.yellow("  Nenhum container de banco de dados (Postgres, MySQL, Mongo, Redis) em execução."));
        return;
      }

      console.log(`\n  ${chalk.bold("Nome".padEnd(20))} ${chalk.bold("Imagem".padEnd(20))} ${chalk.bold("Status".padEnd(20))} ${chalk.bold("Portas")}`);
      console.log("  " + "-".repeat(75));

      lines.forEach((line) => {
        const [name, image, status, ports] = line.split("\t");
        console.log(`  ${chalk.green((name || "").padEnd(20))} ${chalk.blue((image || "").padEnd(20))} ${chalk.yellow((status || "").padEnd(20))} ${chalk.cyan(ports || "")}`);
      });
      console.log("\n");
    } catch (err: any) {
      console.log(chalk.red(`[ERRO] Falha ao consultar containers Docker: ${err.message}`));
    }
  });

dbCommand
  .command("dump <dbName>")
  .option("-c, --container <containerName>", "Nome do container PostgreSQL", "dev-postgres")
  .option("-o, --output <filePath>", "Caminho do arquivo de saída .sql")
  .description("Gera um dump .sql de um banco PostgreSQL rodando no Docker")
  .action(async (dbName: string, options: { container: string; output?: string }) => {
    const outputFile = options.output || `${dbName}_backup_${Date.now()}.sql`;
    console.log(chalk.yellow(`[INFO] Gerando dump do banco '${dbName}' do container '${options.container}'...`));

    try {
      const { stdout } = await execa("docker", [
        "exec",
        "-t",
        options.container,
        "pg_dump",
        "-U",
        "postgres",
        dbName
      ]);

      fs.writeFileSync(outputFile, stdout);
      console.log(chalk.green(`[OK] Backup salvo com sucesso em: ${path.resolve(outputFile)}`));
    } catch (err: any) {
      console.log(chalk.red(`[ERRO] Falha ao gerar dump do banco: ${err.message}`));
    }
  });

dbCommand
  .command("restore <dbName> <sqlFile>")
  .option("-c, --container <containerName>", "Nome do container PostgreSQL", "dev-postgres")
  .description("Restaura um arquivo .sql em um banco PostgreSQL no Docker")
  .action(async (dbName: string, sqlFile: string, options: { container: string }) => {
    if (!fs.existsSync(sqlFile)) {
      console.log(chalk.red(`[ERRO] Arquivo de backup '${sqlFile}' não foi encontrado.`));
      return;
    }

    console.log(chalk.yellow(`[INFO] Restaurando '${sqlFile}' no banco '${dbName}'...`));

    try {
      const sqlContent = fs.readFileSync(sqlFile, "utf-8");
      await execa("docker", [
        "exec",
        "-i",
        options.container,
        "psql",
        "-U",
        "postgres",
        "-d",
        dbName
      ], {
        input: sqlContent
      });

      console.log(chalk.green(`[OK] Banco '${dbName}' restaurado com sucesso!`));
    } catch (err: any) {
      console.log(chalk.red(`[ERRO] Falha ao restaurar banco de dados: ${err.message}`));
    }
  });
