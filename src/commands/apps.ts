import { Command } from "commander";
import chalk from "chalk";
import { apps } from "../config/apps.js";
import { runApp } from "../utils/runner.js";

export const appsCommand = new Command("apps");

appsCommand
  .description("Gerencia e abre aplicações instaladas");

appsCommand
  .command("code")
  .description("Abrir VS Code")
  .action(async () => {
    console.log(chalk.green(`Abrindo ${apps.vscode.name}...`));
    await runApp(apps.vscode.command, apps.vscode.args);
  });

appsCommand
  .command("agy")
  .description("Abrir Antigravity IDE")
  .action(async () => {
    console.log(chalk.green(`Abrindo ${apps.antigravity.name}...`));
    await runApp(apps.antigravity.command, apps.antigravity.args);
  });

appsCommand
  .command("webstorm")
  .description("Abrir WebStorm")
  .action(async () => {
    console.log(chalk.green(`Abrindo ${apps.webstorm.name}...`));
    await runApp(apps.webstorm.command, apps.webstorm.args);
  });

appsCommand
  .command("postman")
  .description("Abrir Postman")
  .action(async () => {
    console.log(chalk.green(`Abrindo ${apps.postman.name}...`));
    await runApp(apps.postman.command, apps.postman.args);
  });

appsCommand
  .command("chrome")
  .description("Abrir Google Chrome")
  .action(async () => {
    console.log(chalk.green(`Abrindo ${apps.chrome.name}...`));
    await runApp(apps.chrome.command, apps.chrome.args);
  });