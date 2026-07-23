import { Command } from "commander";
import chalk from "chalk";

import { run } from "../utils/runner.js";
import { PATHS } from "../config/paths.js";


export const dockerCommand = new Command("docker");

dockerCommand
  .description("Gerenciar infraestrutura Docker");


dockerCommand
  .command("up")
  .description("Subir infraestrutura")
  .action(async () => {

    console.log(
      chalk.green("Subindo Docker...")
    );

    await run(
      "docker",
      [
        "compose",
        "up",
        "-d"
      ],
      PATHS.INFRA
    );

  });


dockerCommand
  .command("down")
  .description("Parar infraestrutura")
  .action(async () => {

    console.log(
      chalk.yellow("Parando Docker...")
    );

    await run(
      "docker",
      [
        "compose",
        "down"
      ],
      PATHS.INFRA
    );

  });


dockerCommand
  .command("ps")
  .description("Listar containers")
  .action(async () => {

    await run(
      "docker",
      [
        "ps"
      ]
    );

  });