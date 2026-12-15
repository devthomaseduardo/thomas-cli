# thomas-cli

> **Nome proposto: Bancada.** O projeto é a bancada de trabalho do dia a dia: abre projetos, sobe a infraestrutura, mostra o estado da máquina e guarda atalhos. O comando continuaria `thomas`. O repositório continua como `thomas-cli` até a troca ser aprovada.

Linha de comando pessoal para a máquina de desenvolvimento do Thomas. Ela acha os projetos do workspace, abre e sobe cada um com um comando, controla a infraestrutura em Docker e os bancos, mostra o estado do sistema e reúne utilitários (git, `.env`, PDF, README e criação de projetos).

Versão 1.2.0, em Node 20 ou mais novo, com Commander, execa, chalk, yaml e pdf-lib. O desenho completo, com as etapas planejadas, está em [docs/DESIGN.md](docs/DESIGN.md).

## Instalar

```bash
npm install
npm run build
npm link            # deixa o comando "thomas" disponível
npm run dev -- system   # roda sem compilar
```

## Como funciona

```
thomas <comando>
   │
   ├─ lê a configuração da máquina: ~/.config/thomas/config.yml (ou $THOMAS_CONFIG)
   ├─ lê os apelidos: ~/.config/thomas/aliases.yml
   ├─ varre as pastas de "roots" atrás de projetos (package.json), até a profundidade configurada
   ├─ junta com o manifesto opcional de cada projeto: <projeto>/.thomas.yml
   └─ resolve o nome digitado por apelido ou busca aproximada e executa o comando
```

- Na primeira execução, a CLI cria `config.yml` e `aliases.yml` com os valores padrão (os de `examples/` mostram o formato).
- Opções globais: `--yes` (pula confirmações), `--dry-run` (só mostra os comandos) e `--verbose`.
- O gerenciador de pacotes e o editor podem ser detectados sozinhos (`auto`).

## Comandos

| Área | Comandos | O que fazem |
| :--- | :--- | :--- |
| Projetos | `search`, `open <nome>`, `start <nome>`, `workspace` | Procura e abre projetos. `start` sobe a infraestrutura, instala dependências, abre o editor, roda o `dev` e abre o navegador |
| Infraestrutura | `infra up`, `down`, `restart`, `logs`, `status`, `ps` | Docker Compose da pasta de infraestrutura e lista de containers |
| Bancos | `db status`, `db dump <banco>`, `db restore <banco> <arquivo.sql>` | PostgreSQL nos containers |
| Sistema | `system`, `diagnose`, `ports`, `ports kill <porta>`, `clean` | CPU, RAM, disco, Docker, portas em uso, diagnóstico com sugestões e limpeza |
| Git | `git sync`, `git clean-branches`, `git save "mensagem"` | Atualiza os repositórios do workspace, apaga branches já juntadas e faz add, commit e push de uma vez |
| Utilitários | `env check`, `env backup`, `pdf merge`, `pdf split`, `readme [nome]` | Compara `.env` com `.env.example`, faz backup, junta e separa PDFs e gera README padrão |
| Criação | `new react`, `new fastify`, `new next`, `new prisma`, `new fullstack` | Cria projetos a partir de modelos |
| Aplicativos | `apps` | Abre VS Code, Antigravity, WebStorm, Postman e Chrome |

Comandos antigos que ainda funcionam, mas mostram aviso de troca: `mem` (use `system`), `doctor` (use `diagnose`) e os comandos `up`, `down`, `restart` e `logs` soltos no nível de cima (use `infra up` e os outros).

## Estrutura

```
src/index.ts, program.ts   entrada e registro dos comandos
src/commands/              um arquivo por comando (infra/ é um grupo)
src/config/                caminhos, valores padrão, leitura, junção e validação da configuração
src/registry/              varredura de projetos, apelidos, manifesto e resolução por nome
src/lib/                   execução de processos, confirmação, editor, navegador, Docker, diagnóstico, logs e erros
examples/                  config.yml, aliases.yml e thomas.yml de exemplo
test/                      junção de configuração, diagnóstico, busca aproximada, ajustes de projeto e resolução
docs/DESIGN.md             desenho da versão modular e das próximas etapas
```

Testes: `npm test` (5 arquivos, executor de testes do Node com `tsx`). Tipos: `npm run typecheck`.

## O que ainda não faz

- **Pedir confirmação em tudo que apaga ou publica.** `git save` faz `git add .`, commit e push sem mostrar o que vai entrar, e `clean` roda `docker system prune -f` direto, mesmo com `confirmDestructive: true` na configuração. O DESIGN.md pede confirmação nesses casos.
- **Funcionar fora do Linux com segurança.** Abrir aplicativos e o navegador depende de `xdg-open` e dos nomes de programa do Linux.
- **Testar os comandos.** Os testes cobrem configuração, busca e diagnóstico, mas nenhum comando de ponta a ponta. Não há CI.
- **Um jeito só de registrar comando.** Metade usa `registerX(program, ctx)` com as opções globais, e a outra metade (`apps`, `pdf`, `workspace`, `ports`, `db`, `git`, `env`, `readme`) é criada solta, sem `--dry-run` nem `--yes`. O arquivo `src/commands/docker.ts` não é registrado.
- **Pasta `templates`.** O `package.json` lista `templates` em `files`, mas a pasta não existe.
- **As rotinas do desenho.** `morning`, `setup`, `backup` e `ship` ainda não existem.

## Planos atuais

Cada item tem uma issue aberta.

- Confirmação e prévia em `git save` e `clean`.
- Registrar todos os comandos do mesmo jeito, com `--dry-run` e `--yes`, e apagar o que não é usado.
- Testes dos comandos com `--dry-run` e CI no GitHub Actions.
- Funcionar no macOS (abrir app e navegador).

## Planos futuros

Do [docs/DESIGN.md](docs/DESIGN.md):

- `thomas morning`: sobe a infraestrutura, abre os projetos do dia e mostra o estado da máquina.
- `thomas setup`: prepara uma máquina nova (programas, configurações e pastas).
- `thomas backup`: receitas de backup de bancos, `.env` e configurações.
- `thomas ship`: verifica, faz commit e push com freios.

## Licença

MIT.
