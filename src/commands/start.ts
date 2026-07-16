import { join } from "node:path";
import type { Command } from "commander";
import type { CommandContext } from "../types.js";
import { openBrowser } from "../lib/browser.js";
import { compose } from "../lib/docker.js";
import { openInEditor } from "../lib/editor.js";
import { exists } from "../lib/fs.js";
import { log } from "../lib/logger.js";
import {
  needsInstall,
  resolveProjectSettings,
  splitCommand,
} from "../lib/project-settings.js";
import { run } from "../lib/run.js";
import { loadRegistry, resolveProject } from "../registry/index.js";

export function registerStart(program: Command, ctx: CommandContext): void {
  program
    .command("start")
    .argument("<name>", "nome ou alias do projeto")
    .description(
      "Inicia projeto: infra opcional, install, editor, dev server, browser",
    )
    .option("--no-editor", "não abrir o editor")
    .option("--no-browser", "não abrir o browser")
    .option("--no-install", "pular install mesmo sem node_modules")
    .option("--no-dev", "não rodar o script dev")
    .option("--no-infra", "não subir serviços de infra do manifesto")
    .action(
      async (
        name: string,
        options: {
          editor?: boolean;
          browser?: boolean;
          install?: boolean;
          dev?: boolean;
          infra?: boolean;
        },
      ) => {
        const registry = loadRegistry(ctx.config);
        const project = resolveProject(name, registry);
        const settings = resolveProjectSettings(project, ctx.config);

        log.info("");
        log.step(`Projeto: ${project.name}`);
        log.info(`  path  ${project.path}`);
        if (settings.url) log.info(`  url   ${settings.url}`);
        log.info("");

        // 1) Infra from manifest
        if (options.infra !== false && settings.infra.length > 0) {
          log.step(
            `Subindo infra: ${settings.infra.join(", ")}`,
          );
          try {
            await compose(
              ctx.config.infra,
              ["up", "-d", ...settings.infra],
              ctx.opts,
            );
            log.ok("Infra no ar");
          } catch (err) {
            log.err(
              `Falha ao subir infra. Verifique os nomes dos serviços (postgres, redis, pgadmin, mailpit).`,
            );
            log.info("  Dica: thomas infra status");
            throw err;
          }
        } else if (settings.infra.length > 0 && options.infra === false) {
          log.debug("Infra pulada (--no-infra)");
        }

        // 2) Install if needed
        const shouldInstall =
          options.install !== false &&
          needsInstall(settings.cwd) &&
          Boolean(settings.install);

        if (shouldInstall && settings.install) {
          log.step(`Dependências ausentes → ${settings.install}`);
          const { cmd, args } = splitCommand(settings.install);
          await run(cmd, args, { cwd: settings.cwd, opts: ctx.opts });
          log.ok("Dependências instaladas");
        } else if (exists(join(settings.cwd, "node_modules"))) {
          log.ok("node_modules ok");
        }

        // 3) Editor
        if (options.editor !== false) {
          log.step("Abrindo editor...");
          await openInEditor(project.path, settings.editor, ctx.opts);
          log.ok("Editor aberto");
        }

        // 4) Browser (before long-running dev so user sees it; small delay)
        const openBrowserFlag =
          options.browser !== false &&
          settings.browser &&
          Boolean(settings.url);

        if (openBrowserFlag && settings.url) {
          // Brief wait so Vite-like servers can bind if user already has one
          if (!ctx.opts.dryRun) {
            await new Promise((r) => setTimeout(r, 800));
          }
          log.step(`Browser → ${settings.url}`);
          await openBrowser(settings.url, ctx.opts);
        }

        // Summary before blocking dev
        log.info("");
        log.ok("Projeto iniciado");
        if (settings.url) log.info(`  URL     ${settings.url}`);
        log.info(
          `  Docker  ${settings.infra.length > 0 ? settings.infra.join(", ") : "—"}`,
        );
        log.info(
          `  Editor  ${options.editor === false ? "skipped" : "open"}`,
        );
        if (settings.dev && options.dev !== false) {
          log.info(`  Dev     ${settings.dev} (foreground — Ctrl+C para parar)`);
        } else {
          log.info(`  Dev     skipped`);
        }
        log.info("");

        // 5) Dev in foreground (blocks)
        if (options.dev !== false && settings.dev) {
          log.step(`Rodando: ${settings.dev}`);
          const { cmd, args } = splitCommand(settings.dev);
          await run(cmd, args, { cwd: settings.cwd, opts: ctx.opts });
        } else if (!settings.dev) {
          log.warn(
            "Nenhum script dev encontrado (manifest.dev ou package.json scripts.dev).",
          );
          log.info("  Defina dev em .thomas.yml se quiser auto-start.");
        }
      },
    );
}
