# Thomas CLI — Redesign como Personal Workstation OS

| Campo | Valor |
|-------|-------|
| **Autor** | Thomas (placeholder) |
| **Data** | 2026-07-16 |
| **Status** | Draft (rev 0.2 — pós-review) |
| **Versão do produto alvo (PR 0)** | **1.1.0** (modularização + deprecations; sem breaking) |
| **Workspace** | `/home/thomas/.grok/worktrees/personal-thomas-cli/2026-07-16-5dc3a050` |
| **Código atual** | `src/index.ts` (~172 linhas) |

---

## Overview

O Thomas CLI é hoje um monólito de ~172 linhas (`src/index.ts`) com Commander + chalk + execa, focado em infra Docker e um gerador React/Vite. Funciona, mas não escala para o produto desejado: uma **CLI pessoal de workstation** que reflete exatamente o fluxo de trabalho do Thomas — não uma ferramenta genérica para o público.

Este documento descreve o redesign completo: estrutura modular (`commands/`, `lib/`, `config/`), registry de projetos com aliases e fuzzy match, manifesto opcional `.thomas.yml`, namespaces de comandos (`infra`, `clean`, `system`, etc.) e orquestração composável (`morning` → `infra` + `start` + `system`). A migração é incremental, com **PR 0** estabelecendo fundação + config + registry + `open`/`search` + `infra` + **preservação de todos os comandos legados** (thin ports), e PRs subsequentes entregando o restante sem big-bang.

**Filosofia:** toda tarefa que se repete semanalmente vira comando. Compose, não duplique. Seguro por padrão. Mensagens humanas. Git com freios. Backup nunca silencioso.

---

## Background & Motivation

### Estado atual

| Aspecto | Situação |
|---------|----------|
| Entry point | `src/index.ts` — tudo em um arquivo |
| Comandos | `up`, `down`, `restart`, `ps`, `logs`, `doctor`, `mem`, `clean`, `new react <name>` |
| Paths | Hardcoded: `INFRA_DIR = ~/workspace/docker-base/infrastructure`, `PERSONAL_DIR = ~/workspace/personal` |
| Templates | `templates/react-vite/` existe e está vazio/não usado |
| Build | `package.json` bin → `./src/index.ts`; `tsc` sem `rootDir`/`outDir` úteis; `types: []` no tsconfig; `jsx: "react-jsx"` desnecessário |
| Docs | README em PT com roadmap parcial |

### Layout real do workspace na máquina

```text
~/workspace/
  personal/          # teron-ai, teron-studio, portfolio-professional, thomas-cli, …
  clients/
  playground/
  docker-base/
    infrastructure/  # docker compose da infra compartilhada
  docker-lab/
  scripts/
  templates/
```

**Infra compose services (verificados nesta máquina):** `postgres`, `redis`, `pgadmin`, `mailpit` em `~/workspace/docker-base/infrastructure/docker-compose.yml`. Pastas auxiliares (ex.: `nginx/`) **não** são serviços top-level do compose — não assumir folder name == service name.

### Pain points

1. **Sem config** — paths hardcoded; não há overrides via env nem arquivo de config de máquina.
2. **Sem registry de projetos** — não há como `thomas open portfolio` resolver `portfolio-professional`.
3. **Comandos flat** — `up`/`down`/`logs` competem no topo; não há namespace `infra`.
4. **Sem orquestração** — não existe `start` (editor + deps + dev + browser) nem `morning`.
5. **`new` limitado** — só `react` via container Docker + shell heredocs; template local vazio.
6. **`doctor`/`mem`/`clean` rasos** — dump de comandos sem interpretação; clean misturado e pouco granular.
7. **Build frágil** — bin aponta para TS fonte; Node não executa TS sem loader; tsconfig incompleto.

### Por que redesenhar agora

O produto-alvo tem **11 pilares** (workspace, setup, project, infra, clean, system, diagnose, git, open, backup, morning). Continuar no monólito tornaria cada feature mais cara e perigosa. A fundação modular + registry desbloqueia o restante com baixo risco.

---

## Goals & Non-Goals

### Goals

1. CLI **pessoal e opinada** — fluxos do Thomas, não pluggable marketplace.
2. Estrutura modular sob `src/` pronta para crescer por PR.
3. **Machine config** com defaults (`~/workspace`) + env overrides + arquivo opcional.
4. **Project registry** (scan + aliases + `.thomas.yml`) com fuzzy match para open/search (e depois start).
5. Namespace **`thomas infra *`** migrando os comandos Docker de compose.
6. **`thomas open` / `thomas search`** como primeiros consumidores do registry.
7. **`thomas start` no PR 1** (não no PR 0) — open + infra opcional + install + dev + browser.
8. Safe-by-default: confirmação em destrutivos; `--yes` / `-y` para skip (a partir dos PRs que introduzem destrutivos novos; PR 0 preserva comportamento atual de `clean`).
9. Erros legíveis em português, com sugestão de próximo passo.
10. Plano de PRs incremental e mergeável.
11. **PR 0 zero-regressão:** toda a superfície atual continua funcionando após o split do monólito.

### Non-Goals

- CLI genérica multi-usuário ou plugin system público.
- Substituir Docker Desktop / Portainer / k8s operators.
- Deploy cloud, CI remoto ou hosting (fora do escopo inicial).
- TUI completa (Ink/Blessed) no PR 0 — prompts interativos simples bastam.
- Suporte a Windows/macOS como first-class (Linux é o target; macOS best-effort depois).
- `thomas start`, `new` interativo, `morning`, `setup`, `backup`, `ship`/`sync` no PR 0.
- Reescrever em outra linguagem (fica TypeScript/Node).

---

## Proposed Design

### Arquitetura de alto nível

```mermaid
flowchart TB
  CLI["thomas (bin)"] --> Program["program.ts"]
  Program --> Ctx["GlobalOpts context"]
  Program --> Cmds["commands/*"]
  Cmds --> Lib["lib/*"]
  Lib --> Config["config load + ensureConfig"]
  Lib --> Registry["project registry"]
  Lib --> Shell["run / execa"]
  Lib --> Confirm["confirm UX"]
  Lib --> Log["logger"]

  Config --> Env["env THOMAS_*"]
  Config --> File["~/.config/thomas/config.yml"]
  Config --> Defaults["defaults"]

  Registry --> Scan["scan workspace roots"]
  Registry --> Aliases["~/.config/thomas/aliases.yml"]
  Registry --> Manifest[".thomas.yml per project"]
```

### Layout de módulos sob `src/`

```text
src/
  index.ts                 # shebang + bootstrap + parse
  program.ts               # monta Commander, GlobalOpts, registra comandos
  types.ts                 # tipos compartilhados (Project, Config, GlobalOpts, …)
  context.ts               # CommandContext { config, opts }

  config/
    defaults.ts            # defaults de máquina
    load.ts                # merge algorithm + ensureConfig()
    schema.ts              # tipos + validação hand-rolled (PR 0)
    paths.ts               # home, config dir, expand ~

  lib/
    run.ts                 # wrapper execa (stdio, cwd, dry-run, verbose)
    confirm.ts             # prompt sim/não; honra opts.yes
    logger.ts              # chalk helpers: info, ok, warn, err, step, debug
    errors.ts              # ThomasError, exit codes, formatError
    fs.ts                  # ensureDir, exists, readYaml, writeYaml
    fuzzy.ts               # match de nomes/aliases
    editor.ts              # resolve editor binary + open path
    browser.ts             # open URL (xdg-open) — PR 1+
    docker.ts              # helpers compose + host docker ps
    git.ts                 # status, commit, push (com freios) — PR 4
    system-info.ts         # CPU, RAM, disk, … — PR 1
    backup.ts              # recipes — PR 7

  registry/
    scan.ts                # percorre roots, detecta projetos
    aliases.ts             # load aliases.yml
    manifest.ts            # parse .thomas.yml
    resolve.ts             # nome → Project (alias → exact → fuzzy)
    index.ts               # API pública do registry

  commands/
    open.ts                # PR 0
    search.ts              # PR 0
    infra/
      index.ts             # namespace parent — PR 0
      up.ts
      down.ts
      logs.ts
      reset.ts             # pode ser stub "not yet" no PR 0 ou full
      status.ts
      restart.ts
    # --- legacy thin ports (PR 0, behavior-identical) ---
    ps.ts                  # host-wide docker ps (NÃO deprecar)
    clean.ts               # script exato atual (sem subcomandos no PR 0)
    doctor.ts              # comportamento atual; sem warn até PR 1
    mem.ts                 # comportamento atual; sem warn até PR 1
    new.ts                 # new react <name> idêntico ao atual
    legacy-infra.ts        # up/down/restart/logs → infra.* com deprecation warn
    # --- later PRs ---
    start.ts               # PR 1
    clean/                 # PR 2 subcommands (substitui clean.ts monólito)
    system.ts              # PR 1
    diagnose.ts            # PR 1
    new/                   # PR 3 interativo
    ship.ts                # PR 4
    sync.ts                # PR 4
    morning.ts             # PR 5
    setup.ts               # PR 6
    backup.ts              # PR 7

templates/                 # raiz do repo (não em src/)
  react-vite/
examples/
  config.yml
  aliases.yml
```

**Nota:** templates permanecem em `templates/` na raiz do repo e são resolvidos via path relativo ao package root (`import.meta.url` → `../templates` a partir de `dist/`).

### GlobalOpts e contexto de comando

Parsed **uma vez** em `program.ts` e passado a todos os registradores:

```typescript
// src/types.ts
export interface GlobalOpts {
  yes: boolean;      // --yes | -y | THOMAS_YES=1
  dryRun: boolean;   // --dry-run | THOMAS_DRY_RUN=1
  verbose: boolean;  // --verbose | -V
}

export interface CommandContext {
  config: ThomasConfig;
  opts: GlobalOpts;
}
```

```typescript
// src/program.ts (padrão)
program
  .option("-y, --yes", "pula confirmações", false)
  .option("--dry-run", "loga comandos sem executar", false)
  .option("-V, --verbose", "debug logs", false);

// Após parse de globals (hook preAction ou parseOptions):
const opts: GlobalOpts = {
  yes: program.opts().yes || process.env.THOMAS_YES === "1",
  dryRun: program.opts().dryRun || process.env.THOMAS_DRY_RUN === "1",
  verbose: program.opts().verbose === true,
};
// ensureConfig() + loadConfig(opts) → ctx
// registerOpen(program, ctx) etc.
```

`run()`, `confirm()` e `logger` recebem `opts` (ou `ctx`), **nunca** releem env de forma ad hoc.

### Fluxo de resolução de projeto

```mermaid
sequenceDiagram
  participant U as User
  participant C as Command
  participant R as Registry
  participant A as aliases.yml
  participant S as Scan
  participant M as .thomas.yml

  U->>C: thomas open portfolio
  C->>R: resolve("portfolio")
  R->>A: lookup alias "portfolio"
  alt alias hit
    A-->>R: path + name
  else no alias
    R->>S: find by name / slug
    S-->>R: candidates
    R->>R: fuzzy rank
  end
  R->>M: load manifest if present
  M-->>R: project-scoped fields (dev, url, infra, …)
  R-->>C: Project
  C->>C: editor open path
```

### Config schema e ordem de resolução

#### Arquivo de máquina: `~/.config/thomas/config.yml`

```yaml
# ~/.config/thomas/config.yml
workspaceRoot: ~/workspace
roots:
  - ~/workspace/personal
  - ~/workspace/clients
  - ~/workspace/playground
infra:
  dir: ~/workspace/docker-base/infrastructure
  composeFile: docker-compose.yml  # opcional
editor: auto                       # auto = detect cursor → code → $EDITOR
browser: true
packageManager: auto               # auto = lockfile por projeto; fallback pnpm
confirmDestructive: true
scan:
  maxDepth: 3
  followSymlinks: false
  packageJsonOnly: true            # ignora bare .git sem package.json/.thomas.yml/compose
  ignore:
    - node_modules
    - .git
    - dist
    - build
    - .next
aliasesFile: ~/.config/thomas/aliases.yml
```

Se roots não existirem no disco, `ensureConfig` / `loadConfig` **loga um aviso** apontando para editar `~/.config/thomas/config.yml` (defaults são da máquina do Thomas; outra máquina precisa ajustar).

#### Aliases: `~/.config/thomas/aliases.yml`

Seed canônico (também em `examples/aliases.yml` no repo):

```yaml
# ~/.config/thomas/aliases.yml
portfolio: ~/workspace/personal/portfolio-professional
teron: ~/workspace/personal/teron-ai
studio: ~/workspace/personal/teron-studio
cli: ~/workspace/personal/thomas-cli
```

PR 0: seed **copiado na primeira criação** de `aliases.yml` se o arquivo não existir (via `ensureConfig`). Edição manual ou futuro `thomas alias` (pós-PR 0). Sem comando `alias` obrigatório no PR 0.

#### Manifesto por projeto: `<project>/.thomas.yml`

```yaml
name: portfolio
# path NÃO é campo do manifesto — o path é sempre o diretório que contém o arquivo
editor: code
dev: npm run dev
url: http://localhost:5173
infra:
  - postgres
  - redis
install: pnpm install
browser: true
cwd: .                 # subdir se monorepo
envFile: .env.example
```

#### Algoritmo único de merge (`config/load.ts`)

**Narrativa única:** deep-merge de menos específico → mais específico; flags sempre vencem. O manifesto de projeto **não** participa do load de máquina.

```typescript
// Pseudo-código — src/config/load.ts

function loadMachineConfig(flags: Partial<ThomasConfig>, env: NodeJS.ProcessEnv): ThomasConfig {
  const defaults = getDefaults();                    // 1. defaults
  const file = readYamlIfExists(configPath()) ?? {}; // 2. machine file
  const fromEnv = envToPartialConfig(env);           // 3. env (THOMAS_*)
  // 4. CLI flags (já parseados; ex. --workspace)
  return deepMerge(defaults, file, fromEnv, flags);
}

function resolveProjectConfig(
  machine: ThomasConfig,
  project: Project,
  flags: GlobalOpts, // yes/dryRun/verbose NUNCA vêm do manifest
): EffectiveProjectSettings {
  const m = project.manifest ?? {};
  // só campos de projeto; machine.editor é fallback
  return {
    editor: m.editor ?? detectEditor(machine.editor),
    dev: m.dev ?? project.detected?.devScript,
    url: m.url,
    infra: m.infra ?? [],
    install: m.install ?? defaultInstall(project),
    browser: m.browser ?? machine.browser,
    cwd: path.join(project.path, m.cwd ?? "."),
    // GlobalOpts (yes, dryRun, verbose) vêm só de flags/env — ignorados no YAML
  };
}
```

| Camada | O que sobrescreve | Escopo |
|--------|-------------------|--------|
| Defaults | — | máquina |
| `config.yml` | defaults | máquina |
| Env `THOMAS_*` | file | máquina |
| CLI flags | env | máquina / invocação |
| `.thomas.yml` | só campos de projeto após resolve | **projeto** (nunca `--yes`) |

#### `ensureConfig()` — first run

```typescript
// Chamado no bootstrap de program.ts (toda invocação, barato se já existe)
async function ensureConfig(): Promise<void> {
  const dir = expand("~/.config/thomas");
  await mkdir(dir, { recursive: true });
  const configPath = join(dir, "config.yml");
  const aliasesPath = join(dir, "aliases.yml");

  if (!exists(configPath)) {
    writeYaml(configPath, serializeDefaults());
    log.info(`Config criado em ${configPath} — edite se seus roots forem diferentes.`);
  }
  if (!exists(aliasesPath)) {
    // copia examples/aliases.yml embutido ou string seed
    writeYaml(aliasesPath, SEED_ALIASES);
    log.info(`Aliases criados em ${aliasesPath}`);
  }
}
```

- **Quando:** todo comando, no bootstrap (antes do action).
- **Concorrência:** write-if-absent; se dois processos criam ao mesmo tempo, conteúdo é idêntico (defaults) — aceitável.
- **Não** sobrescreve arquivos existentes.

#### Validação (PR 0)

Hand-rolled em `schema.ts` (sem zod): checa tipos de campos conhecidos, ignora chaves extras com warn em `--verbose`, normaliza `undefined` vs missing para `exactOptionalPropertyTypes`.

#### Tipos TypeScript (esboço)

```typescript
export interface ThomasConfig {
  workspaceRoot: string;
  roots: string[];
  infra: { dir: string; composeFile?: string };
  editor: string; // "auto" | "code" | "cursor" | …
  browser: boolean;
  packageManager: "auto" | "pnpm" | "npm" | "yarn" | "bun";
  confirmDestructive: boolean;
  scan: {
    maxDepth: number;
    followSymlinks: boolean;
    packageJsonOnly: boolean;
    ignore: string[];
  };
  aliasesFile: string;
}

export interface ProjectManifest {
  name?: string;
  // sem campo path — path = dirname do arquivo
  editor?: string;
  dev?: string;
  url?: string;
  infra?: string[];
  install?: string;
  browser?: boolean;
  cwd?: string;
  envFile?: string;
}

export interface Project {
  name: string;
  path: string;
  aliases: string[];
  manifest?: ProjectManifest;
  detected?: {
    packageManager?: string;
    hasDockerCompose?: boolean;
    scripts?: string[];
  };
}
```

#### Env vars suportadas

| Variável | Efeito |
|----------|--------|
| `THOMAS_WORKSPACE_ROOT` | Override de `workspaceRoot` |
| `THOMAS_INFRA_DIR` | Override do dir da infra |
| `THOMAS_EDITOR` | Editor CLI (`code`, `cursor`, …) |
| `THOMAS_CONFIG` | Path alternativo do config.yml |
| `THOMAS_YES=1` | Fold em `GlobalOpts.yes` |
| `THOMAS_DRY_RUN=1` | Fold em `GlobalOpts.dryRun` |

### Project registry — design detalhado

#### Scan

- Percorre cada path em `config.roots` até `maxDepth`.
- `followSymlinks: false` por default.
- **Prioridade de detecção** (diretório é projeto se tiver, em ordem de preferência para naming):
  1. `.thomas.yml` → name do manifest ou basename
  2. `package.json` → basename (ou `name` field se scoped útil)
  3. `docker-compose.yml` / `compose.yml`
  4. Bare `.git` **somente se** `packageJsonOnly: false` (default **true** → **não** registra bare git sem package/manifest/compose)
- **Nested projects:** com `packageJsonOnly: true` e `maxDepth: 3`, packages internos de monorepos **podem** aparecer se tiverem `package.json`. Aceitável no PR 0; se ruidoso, subir ignore patterns ou reduzir depth na config. Não descer dentro de um dir que já é projeto **além** de um nível extra se o root já tem package.json — regra PR 0:
  - Se dir D é projeto por `.thomas.yml` ou `package.json` na raiz de um root child (ex. `personal/foo`), **ainda** pode escanear filhos até maxDepth (monorepos).
  - Opcional futuro: `scan.stopAtProjectRoot: true`.
- Ignora nomes em `scan.ignore`.
- **Cache:** só in-memory por invocação no PR 0. Disk cache = PR 8.

#### Aliases

- Lookup case-insensitive.
- Path expandido com `~` → absolute; validar que existe (warn se path morto).

#### Fuzzy match

- PR 0: scoring próprio (sem fuse.js).
- Ordem: exact name → exact alias → prefix → substring → levenshtein ≤ 2 se score ≥ limiar.
- 1 candidato claro → usa; vários → lista numerada (TTY) ou erro com lista (non-TTY); zero → exit 3 + hint `thomas search`.

#### Package manager

- Por projeto: se `packageManager: auto` (default), detectar lockfile (`pnpm-lock.yaml` → pnpm, `yarn.lock` → yarn, `package-lock.json` → npm, `bun.lockb` → bun); **fallback `pnpm`**.
- Manifest `install:` sobrescreve o comando completo.

#### Editor detection (`editor: auto`)

Ordem: `cursor` (se no PATH) → `code` → `$EDITOR` → `xdg-open` (último recurso para diretório).

### Superfície de comandos (CLI API)

#### Antes (atual)

```bash
thomas up | down | restart | ps | logs
thomas doctor | mem | clean
thomas new react <name>
```

#### Depois (alvo completo)

```bash
# Workspace
thomas open <name|alias>
thomas search [query]
thomas start <name|alias>         # PR 1+

# Infra (namespace) — compose-scoped
thomas infra up [service...]      # services: postgres redis pgadmin mailpit
thomas infra down
thomas infra restart [service...]
thomas infra logs [-f] [service...]
thomas infra status [--all]       # default: compose ps; --all: host docker ps
thomas infra reset                # CONFIRM — PR 0 ou PR 1

# Host Docker (top-level, sem deprecation)
thomas ps                         # docker ps (host-wide) — igual ao atual

# Clean
thomas clean                      # PR 0: script exato atual
thomas clean docker|node|cache|all  # PR 2+

# System & diagnose (PR 1+)
thomas system
thomas diagnose
thomas doctor                     # PR 0: idêntico; PR 1: + warn → diagnose
thomas mem                        # PR 0: idêntico; PR 1: + warn → system

# Project
thomas new                        # PR 3 interativo
thomas new react <name>           # sempre suportado

# Git (PR 4)
thomas ship
thomas sync

# Backup (PR 7)
thomas backup [targets...]

# Rituals
thomas morning                    # PR 5
thomas setup                      # PR 6

# Globals
thomas --yes | -y
thomas --dry-run
thomas --verbose | -V
thomas --version
thomas --help
```

#### Compatibilidade / breaking

| Comando antigo | Destino | PR | Estratégia |
|----------------|---------|-----|------------|
| `thomas up` | `thomas infra up` | 0 | Alias deprecado: warn amarelo + executa `infra up` |
| `thomas down` | `thomas infra down` | 0 | Idem |
| `thomas restart` | `thomas infra restart` | 0 | Idem |
| `thomas logs` | `thomas infra logs` | 0 | Idem |
| `thomas ps` | **permanece host-wide** `docker ps` | 0 | **Não é alias de `infra status`**. Comportamento idêntico ao atual. `infra status` = compose-scoped; `infra status --all` = host-wide |
| `thomas doctor` | `thomas diagnose` (PR 1) | 0→1 | PR 0: port thin, **sem** deprecation warn. PR 1: warn + alias para diagnose |
| `thomas mem` | `thomas system` (PR 1) | 0→1 | PR 0: port thin, **sem** warn. PR 1: warn + alias |
| `thomas clean` | subcomandos no PR 2 | 0→2 | PR 0: **script byte-a-byte equivalente ao atual** (npm/yarn/pnpm cache + docker container/image/builder prune -f, **sem** confirm). PR 2: subcomandos; `clean` sem args → menu ou `clean cache` **sem** docker prune; docker prune move para `clean docker` com note de deprecation |
| `thomas new react <name>` | igual | 0 | Thin port idêntico; PR 3 adiciona interativo |

**Regra PR 0:** monólito some; **nenhum comando atual some**. Deprecation warnings **somente** para `up`/`down`/`restart`/`logs` (infra renames). Não avisar para comandos-alvo que ainda não existem.

### Comportamento dos pilares (detalhe de implementação)

#### 1. `thomas open` / `thomas search` (PR 0)

```bash
thomas open portfolio
# → resolve → run(editor, [project.path])

thomas search
thomas search teron
# → tabela: name | path | aliases | hasManifest
```

#### 2. `thomas start` (PR 1 — fora do PR 0)

Ordem:
1. Resolve projeto
2. Se `manifest.infra?.length` → `docker compose up -d <services...>` no infra dir (nomes 1:1 com compose: `postgres`, `redis`, `pgadmin`, `mailpit`). Serviço desconhecido → erro do compose + hint `thomas infra status`
3. Se `node_modules` ausente e há install/package.json → install
4. Abre editor
5. `dev` em **foreground** por padrão; `--detach` futuro
6. Se `browser` e `url` → wait/sleep + `xdg-open`

#### 3. `thomas infra *` (PR 0)

- `cwd` = `config.infra.dir`
- CLI: `docker compose` v2
- Serviços conhecidos: **`postgres`, `redis`, `pgadmin`, `mailpit`**
- `thomas infra up [service...]` → `docker compose up -d …args` (passa services através)
- `thomas infra status` → `docker compose ps` (compose-scoped)
- `thomas infra status --all` → `docker ps` (host-wide, mesmo que top-level `ps`)
- `reset`: confirm → `down -v` → `up -d` (pode entrar no PR 0 se trivial)
- Serviço inválido: não engolir erro; surface stderr do compose + `Dica: thomas infra status`

#### 4. `thomas clean`

**PR 0 — comportamento exato atual** (`src/index.ts` 73–88):

```bash
npm cache clean --force 2>/dev/null || true
yarn cache clean 2>/dev/null || true
pnpm store prune 2>/dev/null || true
docker container prune -f
docker image prune -f
docker builder prune -f
```

Sem confirmação (paridade com hoje). Sem subcomandos.

**PR 2 — redesign:**

| Subcomando | Ações | Confirm |
|------------|-------|---------|
| `cache` | npm/yarn/pnpm cache (+ thomas cache) | não |
| `node` | alias/similar a cache de package managers | não |
| `docker` | container/image/builder prune; `--volumes` opcional | volumes: sim; prune básico: warn one-liner (hoje era silencioso) |
| `all` | união | sim |
| `clean` (sem args) | **não** roda docker prune; menu interativo **ou** alias `clean cache` + deprecation note: “docker prune moveu-se para `thomas clean docker`” | — |

#### 5. `thomas system` (PR 1)

Agrega: `free -h`, loadavg, `df -h /`, swap, thermal se existir, contagem containers, top processos (como `mem`).

#### 6. `thomas diagnose` (PR 1)

Heurísticas: disco > 90%, exited containers, docker down, swap; findings + comando sugerido.

#### 7. `thomas new`

- **PR 0:** thin port do `new react <name>` atual (docker node:22-alpine + Dockerfile/compose heredocs).
- **PR 3:** wizard interativo + templates reais em `templates/`.

#### 8. `thomas ship` / `thomas sync` (PR 4)

**ship — regras de segurança implementáveis:**

1. Recusar se não for git repo (`exit 3` ou 1 com code `NOT_A_REPO`).
2. Mostrar resumo de `git status` (short); **confirm** a menos que `--yes`.
3. Staging: default **`git add -u`** (só tracked) **ou** staged paths explícitos; **`git add -A` só com `--all`**.
4. **Recusar** stage de paths que casem `**/.env`, `**/.env.*` (exceto `.env.example`), `**/id_rsa`, `**/*.pem`, `**/*credential*` a menos que `--include-env` + confirm extra.
5. Commit com mensagem (prompt se omitida).
6. Push **sem** `--force` / `--force-with-lease`.
7. Se branch sem upstream: **falhar** com mensagem sugerindo `git push -u origin HEAD` — não adivinhar remote/branch.
8. Se push rejeitado (non-ff): falhar com hint `thomas sync` / pull; nunca force.

**sync:**
- `git pull --ff-only` (falha se diverge)
- install se lockfile mudou
- compose pull/up se cwd/projeto tiver compose ou se for infra dir

#### 9. `thomas backup` (PR 7)

**Recipes explícitas** (não “copiar o mundo”):

| Target | O que copia | Notas |
|--------|-------------|-------|
| `projects` | Arquivo `projects.txt`: lista de roots + por repo: path, git remote -v, branch | **Não** tree completa; **não** `node_modules` |
| `ssh` | `~/.ssh/*` com `cp -a` (preserva mode); log **somente filenames**, nunca conteúdo | perms 600/700 no destino |
| `vscode` | `~/.config/Code/User/{settings.json,keybindings.json,snippets}` | paths Linux |
| `snippets` | redundante com vscode snippets ou path dedicado | |
| `zshrc` | `~/.zshrc` (+ `~/.zshrc.local` se existir) | |
| `compose` | `config.infra.dir` compose file(s) + **somente** `.env.example` | **nunca** `.env` por default |
| `env` | só se pedido; só `.env.example` por default; `.env` real exige `--include-secrets` + confirm | plain-copy risk documentado |

- Destino: `~/Backups/thomas/YYYY-MM-DD-HHMM/` (config `backup.dest`)
- Sempre escreve `MANIFEST.txt` com paths copiados + tamanhos
- `followSymlinks: false` no copy
- Check espaço em disco (`df`) antes se estimativa > 100MB; warn
- Nunca silent success
- Criptografia: **open question** (plain copy por default; risco documentado)

#### 10. `thomas morning` (PR 5)

```text
system → infra up → diagnose → optional start(pinned projects)
```

```yaml
morning:
  infra: true
  projects: [portfolio, teron]
  diagnose: true
```

#### 11. `thomas setup` (PR 6)

Idempotente por estágio. Antes de mutar shell rc: **backup** `~/.zshrc` → `~/.zshrc.thomas-bak-<date>`.

| Stage | Check | Install (exemplo Linux) | needsSudo | Skip se |
|-------|-------|-------------------------|-----------|---------|
| git | `git --version` | distro package | sim | git ok |
| curl | `curl --version` | distro package | sim | ok |
| node | `node -v` ≥ 22 | fnm ou NodeSource (documentar URL; prefer fnm user-space) | fnm: não; nodesource: sim | node ok |
| pnpm | `pnpm -v` | `corepack enable && corepack prepare pnpm@latest --activate` | não | pnpm ok |
| docker | `docker --version` + daemon | docs oficiais Docker CE | sim | docker + daemon ok |
| code | `code --version` | .deb Microsoft ou skip + hint | varia | code/cursor ok |
| code-exts | lista em `data/vscode-extensions.txt` | `code --install-extension` | não | já instalada |
| fonts | checar dir fonts | copiar/baixar lista opinada | não | presentes |
| oh-my-zsh | `~/.oh-my-zsh` | install script oficial **com dry-run print** | não | dir existe |
| zsh-aliases | marcador `# thomas-cli` no zshrc | append block; backup prévio | não | marcador presente |
| ssh | `~/.ssh/id_*.pub` | `ssh-keygen -t ed25519` (prompt) | não | pub key existe |

- Failure policy: **continuar** estágios seguintes; exit ≠ 0 se algum obrigatório falhou; print resumo final OK/FAIL/SKIP
- Rollback: não tenta uninstall global; só não reescreve zshrc sem backup
- `--dry-run`: imprime checks + comandos sem executar
- Nunca `curl | sh` sem echo do script URL e confirm (exceto se `--yes` em TTY consciente)

### Error handling e confirmation UX

#### Exit codes (convenção)

| Code | Uso |
|------|-----|
| 0 | sucesso |
| 1 | erro genérico / runtime |
| 2 | usage / args inválidos (Commander) |
| 3 | not found (projeto, path, repo) |
| 4 | aborted by user (confirm no) |

`ThomasError.exitCode` mapeia o acima. Catch top-level em `program.ts` com `.exitOverride()` do Commander para usage → 2.

```typescript
export class ThomasError extends Error {
  constructor(
    message: string,
    public code: string,
    public hint?: string,
    public exitCode = 1,
  ) { super(message); }
}
```

#### Confirmação

- `opts.yes` → true; non-TTY sem yes → abort exit 4
- Destrutivos (quando existirem): `infra reset`, `clean all`, `clean docker --volumes`, backup overwrite, setup zshrc append sem bak, ship com `--include-env`

### Diagrama de orquestração `morning` / `start` (pós-PR 0)

```mermaid
flowchart LR
  morning --> system
  morning --> infra_up["infra up"]
  morning --> diagnose
  start --> resolve
  resolve --> infra_maybe["infra up services"]
  resolve --> install_maybe["install deps"]
  resolve --> open_ed["open editor"]
  resolve --> dev["run dev"]
  resolve --> browser_maybe["open browser"]
```

---

## API / Interface Changes

### `package.json` (PR 0)

```json
{
  "name": "thomas-cli",
  "version": "1.1.0",
  "type": "module",
  "engines": {
    "node": ">=22"
  },
  "bin": {
    "thomas": "./dist/index.js"
  },
  "files": [
    "dist",
    "templates",
    "examples"
  ],
  "scripts": {
    "dev": "tsx src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "typecheck": "tsc --noEmit",
    "test": "node --import tsx --test test/**/*.test.ts",
    "prepare": "npm run build"
  }
}
```

**Install local após PR 0:**

```bash
npm install && npm run build && npm link
# dev sem build: npm run dev -- search
```

- `bin` **só** `dist/index.js` após build (não aponta para TS).
- Shebang `#!/usr/bin/env node` em `src/index.ts` (preservado no emit se tsc configured; ou adicionar banner).
- Dev: `tsx` via `npm run dev -- <args>`.
- Drop `jsx` do tsconfig (CLI não usa React).
- `prepare` build para `npm link`/`npm install` local reconstruir dist.

### `tsconfig.json` (PR 0)

```json
{
  "compilerOptions": {
    "rootDir": "./src",
    "outDir": "./dist",
    "module": "nodenext",
    "target": "esnext",
    "types": ["node"],
    "lib": ["esnext"],
    "strict": true,
    "skipLibCheck": true,
    "sourceMap": true,
    "declaration": true,
    "moduleDetection": "force",
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true
  },
  "include": ["src/**/*"]
}
```

**Intencional:** sem `jsx`.

### Dependências novas (por fase)

| Fase | Deps |
|------|------|
| PR 0 | `yaml`; opcional scan nativo sem fast-glob (readdir recursive) |
| PR 0 tests | built-in `node:test` + `tsx` (já devDep) |
| PR 3 | `@inquirer/prompts` |
| Opcional depois | `fuse.js`, `cli-table3` |

### Interface crítica: registry

```typescript
export async function loadRegistry(config: ThomasConfig): Promise<Registry>;
export async function resolveProject(
  query: string,
  registry: Registry,
  opts?: { interactive?: boolean },
): Promise<Project>;
export function searchProjects(query: string | undefined, registry: Registry): Project[];
```

### Interface crítica: run

```typescript
export async function run(
  file: string,
  args: string[],
  opts?: { cwd?: string; dryRun?: boolean; silent?: boolean; verbose?: boolean },
): Promise<void>;
```

### Testes (PR 0 mínimo)

| Unit | Fixture |
|------|---------|
| `deepMerge` / `loadMachineConfig` | yaml fragments + env |
| `fuzzy` rank | lista fixa de nomes |
| `resolveProject` | registry in-memory (aliases + projects) |

Sem e2e docker obrigatório no PR 0.

---

## Data Model Changes

| Artefato | Path | Conteúdo |
|----------|------|----------|
| Machine config | `~/.config/thomas/config.yml` | roots, infra, editor, … |
| Aliases | `~/.config/thomas/aliases.yml` | map name → path |
| Manifest | `<project>/.thomas.yml` | dev, url, infra, … |
| Cache (PR 8) | `~/.cache/thomas/registry.json` | scan snapshot |
| Backup output | `~/Backups/thomas/<date>/` | recipes + MANIFEST.txt |

### Migração

1. `ensureConfig()` no bootstrap cria config + aliases seed se ausentes; loga paths.
2. Projetos **não** precisam de `.thomas.yml` para open/search.
3. Nenhuma migração destrutiva.

---

## Alternatives Considered

### 1. Manter monólito `index.ts` e só adicionar comandos

| Prós | Contras |
|------|---------|
| Zero refactor | Ilegível; merge hell; testes impossíveis |

**Rejeitado.**

### 2. Framework CLI pesado (oclif, nest-commander, clipanion)

| Prós | Contras |
|------|---------|
| Estrutura opinada | Overkill pessoal; acoplamento |

**Rejeitado:** Commander modular basta.

### 3. Config só via env, sem YAML

**Rejeitado:** aliases e roots pedem arquivo.

### 4. Registry só por aliases manuais (sem scan)

**Parcialmente rejeitado:** aliases first-class + scan para discovery.

### 5. Reescrita em Go/Rust

**Rejeitado:** stack Node/TS do dia a dia.

### 6. Duas CLIs (`thomas` infra-only + `thomas-ws` workspace) ou thin bash em `~/workspace/scripts`

| Prós | Contras |
|------|---------|
| Menos refactor no bin atual; scripts já existem | UX fragmentada; `morning` não orquestra; duplica flags/confirm; PATH mental “qual bin?” |

**Rejeitado:** uma CLI modular TypeScript unifica open/search/infra/morning e evita drift entre bash e node.

---

## Security & Privacy Considerations

| Ameaça | Severidade | Mitigação |
|--------|------------|-----------|
| `clean` / `infra reset` destrutivo | Alta | PR 0 clean = paridade atual (sem confirm, documentado). PR 2+ confirm em all/volumes; reset sempre confirm |
| `ship` force-push | Alta | Nunca `--force*` |
| `ship` stage de secrets | Alta | blocklist `.env`/keys; default `add -u`; `--include-env` + confirm |
| Backup `.env` | Alta | default só `.env.example`; secrets opt-in |
| Backup SSH | Alta | mode preserve; log só filenames |
| Path traversal alias | Média | realpath; warn path fora de roots |
| `setup` half-applied | Média | estágios independentes; resumo; dry-run; zshrc backup |
| `setup` curl\|sh | Média | print URL; confirm; prefer user-space (fnm) |
| Plain backup sem crypto | Média | documentado; OQ restic/gpg |

**Auth:** N/A. **Telemetria:** nenhuma.

---

## Observability

1. Logger: `debug|info|warn|error`; `--verbose` → debug.
2. Step markers PT.
3. Dry-run imprime comandos.
4. Exit codes 0–4 (tabela acima).
5. History log opcional — **não PR 0**.

---

## Rollout Plan

1. Deprecation warnings só onde o alvo **já existe** (`up`→`infra up`, etc.).
2. PRs mergeáveis (## PR Plan).
3. `npm i && npm run build && npm link` após pull.
4. Rollback: git revert; surface legada permanece até major 2.0.0.
5. Smoke + unit tests do PR 0 checklist.

---

## Risks & Mitigations

| Risco | Severidade | Mitigação |
|-------|------------|-----------|
| Scan lento / ruidoso | Média | maxDepth, packageJsonOnly, ignore, followSymlinks false |
| Fuzzy abre projeto errado | Alta | exact/alias first; multi-match pede escolha |
| Escopo creep PR 0 | Alta | hard cut: sem start; legacy thin ports |
| `exactOptionalPropertyTypes` + YAML | Média | normalizar no load |
| bin TS sem build | Média | dist only + prepare |
| Clean atual prune docker sem confirm | Média (legado) | documentar; PR 2 endurece |

---

## Key Decisions

1. **Personal-only** — opinião hardcode é feature.
2. **Commander modular, sem framework pesado.**
3. **Config XDG `~/.config/thomas/` + env + flags** com merge defaults→file→env→flags; manifest só no escopo projeto.
4. **Registry = scan + aliases + optional `.thomas.yml`.**
5. **`infra` namespace** para compose; deprecation só em `up`/`down`/`restart`/`logs`.
6. **`ps` top-level permanece host-wide** `docker ps`; `infra status` é compose-scoped (`--all` = host).
7. **PR 0 sem `start`** — start completo no PR 1.
8. **PR 0 preserva 100% da surface legada** via thin ports (`clean`, `doctor`, `mem`, `new`, `ps`).
9. **`doctor`/`mem` sem warn até PR 1** (quando `diagnose`/`system` existem).
10. **`clean` PR 0 = script exato atual**; redesign subcomandos no PR 2.
11. **Safe-by-default** para features novas; não reescrever confirm do clean legado no PR 0.
12. **Git com freios** — ship: no force, blocklist secrets, add -u default, fail claro sem upstream.
13. **Backup por recipes + MANIFEST.txt**, nunca silencioso; projects = metadata, não full tree.
14. **Versão 1.1.0** na modularização; **2.0.0** reservado para remover aliases legados (`up`, etc.).
15. **Mensagens PT; ids de código EN.**
16. **Validação hand-rolled no PR 0** (sem zod).
17. **Package manager: lockfile detect, fallback pnpm.**
18. **Editor auto: cursor → code → $EDITOR → xdg-open.**
19. **Infra services canônicos: postgres, redis, pgadmin, mailpit.**
20. **Testes unitários mínimos no PR 0** para merge/fuzzy/resolve.

---

## Open Questions

| # | Questão | Status |
|---|---------|--------|
| 1 | Editor default | **Resolvido (default):** `auto` = cursor → code → `$EDITOR` → xdg-open |
| 2 | Lista aliases seed | **Resolvido (PR 0):** portfolio, teron, studio, cli → paths personal/* (examples + ensureConfig) |
| 3 | `start` no PR 0 ou 1? | **Resolvido:** **PR 1 apenas** — PR 0 sem start |
| 4 | Nomes de serviços infra | **Resolvido:** `postgres`, `redis`, `pgadmin`, `mailpit` (compose real). nginx dir ≠ service |
| 5 | Package manager | **Resolvido (PR 0 default):** auto por lockfile, fallback pnpm |
| 6 | `clean` sem args (longo prazo) | **Resolvido interim:** PR 0 = script atual; **PR 2** define menu ou `clean cache` sem docker prune |
| 7 | Onde versionar templates | **Aberto:** monorepo `templates/` vs `~/workspace/templates` |
| 8 | Backup crypto | **Aberto:** plain default; restic/gpg depois? |
| 9 | Remoção aliases `up`/`down`/… | **Resolvido (política):** remover em **2.0.0**; 1.x mantém deprecations |
| 10 | zsh completion | **Aberto:** PR 8 polish |

---

## References

- Código atual: `src/index.ts`
- `package.json`, `tsconfig.json`, `README.md`
- `templates/react-vite/` vazio
- Layout: `~/workspace/{personal,clients,playground,docker-base,docker-lab,scripts,templates}`
- Compose services: `~/workspace/docker-base/infrastructure/docker-compose.yml` → postgres, redis, pgadmin, mailpit
- XDG Base Directory; Docker Compose V2

---

## PR Plan

Cada PR reviewable e mergeável. **PR 0 = fundação obrigatória, sem start.**

---

### PR 0 — Foundation: modules, config, registry, open/search, infra, legacy ports, build

| Campo | Valor |
|-------|-------|
| **Título** | `feat: fundação modular, config, registry, open/search, infra e ports legados` |
| **Deps** | Nenhuma |
| **Arquivos** | `src/index.ts`, `src/program.ts`, `src/context.ts`, `src/types.ts`, `src/config/*`, `src/lib/{run,logger,errors,confirm,fs,fuzzy,editor,docker}.ts`, `src/registry/*`, `src/commands/{open,search,ps,clean,doctor,mem,new,legacy-infra}.ts`, `src/commands/infra/*`, `test/**/*.test.ts`, `tsconfig.json`, `package.json` (1.1.0, bin dist, engines, prepare, test), `examples/{config,aliases}.yml`, `README.md` |
| **Descrição** | Split monólito; `ensureConfig` + merge defaults→file→env→flags; registry scan+aliases+fuzzy; `open`/`search`; `infra up|down|restart|logs|status[--all]`; deprecation **só** up/down/restart/logs; **thin ports behavior-identical** para clean/doctor/mem/new/ps; GlobalOpts; build dist; unit tests merge/fuzzy/resolve. **Fora de escopo:** start, diagnose, system, clean subcommands, new interativo, ship, morning, setup, backup. |

#### PR 0 — Implementation checklist (ordenado)

1. [ ] Ajustar `tsconfig` (rootDir/outDir/types node; drop jsx) e `package.json` (1.1.0, bin dist, engines, scripts, prepare).
2. [ ] `lib/run`, `logger`, `errors`, `fs`, `confirm` (mesmo se clean ainda não confirme).
3. [ ] `config/defaults`, `load` (pseudo-código), `ensureConfig`, `schema` hand-rolled.
4. [ ] `registry/scan|aliases|manifest|resolve|fuzzy` + seed aliases.
5. [ ] `commands/infra/*` + `legacy-infra` (up/down/restart/logs + warn).
6. [ ] `commands/ps` = host `docker ps`.
7. [ ] Thin ports: `clean` (script atual), `doctor`, `mem`, `new react`.
8. [ ] `commands/open`, `commands/search` + `lib/editor` (auto detect).
9. [ ] `program.ts` GlobalOpts + register all; `index.ts` slim.
10. [ ] Unit tests + examples + README.
11. [ ] `npm run build && npm link` smoke.

#### PR 0 — Acceptance commands

```bash
npm install && npm run build && npm link
thomas --help
thomas search
thomas search teron
thomas open cli                 # ou portfolio se alias seed + path existem
thomas infra status
thomas infra status --all
thomas ps                       # host-wide; equivalente prático ao antigo
thomas up                       # warn deprecation + sobe infra
thomas down                     # warn + down
thomas logs                     # warn + logs (Ctrl+C)
thomas doctor                   # sem warn deprecation
thomas mem                      # sem warn deprecation
thomas clean                    # mesmo comportamento do script atual
# thomas new react smoke-tmp  # opcional / em playground
npm test
```

#### PR 0 — Explicitly out of scope

`start`, `system`, `diagnose`, `clean docker|…`, `new` interativo, `ship`, `sync`, `morning`, `setup`, `backup`, `infra reset` (opcional se trivial), disk registry cache, zsh completion.

---

### PR 1 — Start + system + diagnose

| Campo | Valor |
|-------|-------|
| **Título** | `feat: start, system e diagnose` |
| **Deps** | PR 0 |
| **Arquivos** | `src/commands/start.ts`, `system.ts`, `diagnose.ts`, `src/lib/system-info.ts`, `src/lib/browser.ts`; atualizar `doctor`/`mem` com deprecation warn → diagnose/system |
| **Descrição** | `start` completo; `system`; `diagnose`; **agora sim** warnings doctor→diagnose, mem→system. |

---

### PR 2 — Clean granular

| Campo | Valor |
|-------|-------|
| **Título** | `feat: clean docker\|node\|cache\|all com confirmação` |
| **Deps** | PR 0 |
| **Arquivos** | `src/commands/clean/*` (substitui thin `clean.ts`) |
| **Descrição** | Subcomandos; `clean` sem args = cache ou menu **sem** docker prune; docker prune em `clean docker`; note de migração; confirm em `all`/volumes. |

---

### PR 3 — `new` interativo + templates

| Campo | Valor |
|-------|-------|
| **Título** | `feat: thomas new interativo e templates` |
| **Deps** | PR 0 |
| **Arquivos** | `src/commands/new/*`, `templates/**`, `@inquirer/prompts` |
| **Descrição** | Wizard; mantém `new react <name>`; preenche templates. |

---

### PR 4 — Git: ship + sync

| Campo | Valor |
|-------|-------|
| **Título** | `feat: thomas ship e thomas sync` |
| **Deps** | PR 0 |
| **Arquivos** | `src/commands/ship.ts`, `sync.ts`, `src/lib/git.ts` |
| **Descrição** | Regras de segurança ship (status, confirm, add -u, blocklist env, no force, fail sem upstream); sync ff-only. |

---

### PR 5 — Morning

| Campo | Valor |
|-------|-------|
| **Título** | `feat: thomas morning` |
| **Deps** | PR 0, PR 1 |
| **Arquivos** | `src/commands/morning.ts`, config `morning` |
| **Descrição** | system → infra up → diagnose → start pinned. |

---

### PR 6 — Setup

| Campo | Valor |
|-------|-------|
| **Título** | `feat: thomas setup` |
| **Deps** | PR 0 |
| **Arquivos** | `src/commands/setup.ts`, `data/vscode-extensions.txt` |
| **Descrição** | Estágios da tabela setup; dry-run; zshrc backup; resumo OK/FAIL/SKIP. |

---

### PR 7 — Backup

| Campo | Valor |
|-------|-------|
| **Título** | `feat: thomas backup` |
| **Deps** | PR 0 |
| **Arquivos** | `src/commands/backup.ts`, `src/lib/backup.ts` |
| **Descrição** | Recipes (projects metadata, ssh, vscode, zshrc, compose, env); MANIFEST.txt; sem silent. |

---

### PR 8 — Polish

| Campo | Valor |
|-------|-------|
| **Título** | `chore: zsh completion, cache de scan, prep 2.0 deprecations` |
| **Deps** | PRs 0–7 estáveis no uso diário |
| **Arquivos** | `completions/thomas.zsh`, registry disk cache, CHANGELOG |
| **Descrição** | DX final; remoção real de aliases só em release 2.0.0. |

---

### Ordem e grafo de dependências

```mermaid
flowchart TD
  PR0[PR0 Foundation open search infra legacy]
  PR1[PR1 start system diagnose]
  PR2[PR2 clean]
  PR3[PR3 new templates]
  PR4[PR4 ship sync]
  PR5[PR5 morning]
  PR6[PR6 setup]
  PR7[PR7 backup]
  PR8[PR8 polish]

  PR0 --> PR1
  PR0 --> PR2
  PR0 --> PR3
  PR0 --> PR4
  PR0 --> PR6
  PR0 --> PR7
  PR1 --> PR5
  PR0 --> PR5
  PR2 -.-> PR5
  PR1 --> PR8
  PR2 --> PR8
  PR3 --> PR8
  PR4 --> PR8
  PR5 --> PR8
  PR6 --> PR8
  PR7 --> PR8
  PR0 --> PR8
```

**Paralelismo após PR 0:** PR2, PR3, PR4, PR6, PR7 em paralelo; PR1 desbloqueia morning (PR5); PR8 no final.

---

*Fim do design document — Draft 0.2 (pós-review)*
