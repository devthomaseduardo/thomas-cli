import { Command } from "commander";
import chalk from "chalk";
import fs from "node:fs";
import path from "node:path";

export const readmeCommand = new Command("readme");

readmeCommand
  .description("Gera um README.md padronizado e profissional para o seu projeto")
  .argument("[projectName]", "Nome do projeto (opcional)")
  .option("-t, --techs <techs>", "Lista de tecnologias separadas por vírgula (ex: React,Fastify,Docker,PostgreSQL)")
  .option("-o, --output <file>", "Nome do arquivo de saída", "README.md")
  .action((projectName?: string, options?: { techs?: string; output?: string }) => {
    const cwd = process.cwd();
    const name = projectName || path.basename(cwd);
    const outputFile = options?.output || "README.md";

    const techsList = options?.techs
      ? options.techs.split(",").map((t) => t.trim())
      : ["TypeScript", "Node.js", "Docker", "PostgreSQL"];

    console.log(chalk.cyan(`[INFO] Gerando README.md padronizado para o projeto '${name}'...`));

    const content = `# ${name}

Projeto padronizado na **Thomas Workstation**.

---

## Visão Geral

O **${name}** é uma aplicação construída com o objetivo de solucionar problemas específicos de forma modular, performática e escalável.

---

## Tecnologias Utilizadas

${techsList.map((t) => `- **${t}**`).join("\n")}

---

## Como Executar o Projeto

### Pré-requisitos

- **Node.js** (v20+ recomendada)
- **Docker** & **Docker Compose**
- **NPM** ou **PNPM**

### 1. Clonar o Repositório

\`\`\`bash
git clone https://github.com/thomas/${name}.git
cd ${name}
\`\`\`

### 2. Configurar Variáveis de Ambiente

\`\`\`bash
cp .env.example .env
\`\`\`

### 3. Subir a Infraestrutura (Docker)

\`\`\`bash
docker compose up -d
\`\`\`

### 4. Instalar Dependências e Iniciar

\`\`\`bash
npm install
npm run dev
\`\`\`

---

## Estrutura do Projeto

\`\`\`text
${name}/
├── src/
│   ├── components/
│   ├── controllers/
│   ├── services/
│   └── index.ts
├── docker-compose.yml
├── Dockerfile
├── package.json
└── README.md
\`\`\`

---

## Licença

Este projeto está sob a licença MIT. Para mais detalhes, veja o arquivo [LICENSE](LICENSE).
`;

    const targetPath = path.join(cwd, outputFile);
    fs.writeFileSync(targetPath, content);

    console.log(chalk.bold.green(`[OK] ${outputFile} padronizado gerado com sucesso em: ${targetPath}\n`));
  });
