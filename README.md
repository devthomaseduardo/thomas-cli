# thomas-cli

CLI **pessoal** para a Thomas Workstation — atalhos, automações e orquestração do fluxo diário de desenvolvimento.

> Versão **1.2.0** — fundação + `start` / `system` / `diagnose` / `apps` / `db` / `ports` / `git` / `env` / `pdf` / `readme`.

Design completo: [`docs/DESIGN.md`](docs/DESIGN.md)

---

## Instalação

```bash
npm install
npm run build
npm link
```

Dev sem build:

```bash
npm run dev -- system
```

---

## Comandos e Funcionalidades

### Workspace e Projetos

```bash
thomas search
thomas open portfolio
thomas start portfolio          # infra + install + editor + dev + browser
thomas workspace               # lista projetos no workspace
```

### Infraestrutura & Banco de Dados

```bash
thomas infra up
thomas infra down
thomas infra status
thomas db status               # status dos bancos no Docker
thomas db dump <dbName>        # backup .sql de banco PostgreSQL
thomas db restore <dbName> <sqlFile>
```

### Sistema & Diagnóstico

```bash
thomas system                  # CPU, RAM, disco, Docker, processos
thomas diagnose                # diagnóstico de ambiente + sugestões
thomas ports                   # lista portas TCP em uso
thomas ports kill <porta>      # encerra processo na porta travada
thomas clean                   # limpeza segura do ambiente
```

### Utilitários & Geradores

```bash
thomas readme [nome]           # gera README.md padronizado
thomas env check               # compara .env com .env.example
thomas env backup              # backup de variáveis .env
thomas pdf merge doc1.pdf doc2.pdf -o final.pdf
thomas pdf split documento.pdf
thomas new react <nome>        # cria projeto React + Vite
thomas new fastify <nome>      # cria API Fastify
thomas new next <nome>         # cria App Next.js
thomas new prisma              # configura Prisma ORM
thomas new fullstack <nome>    # monorepo Full Stack
```

### Git & DevOps

```bash
thomas git sync                # sincroniza repositórios do workspace
thomas git clean-branches      # remove branches mescladas
thomas git save "mensagem"     # git add, commit e push rápidos
```

---

## Licença

MIT
