import { Command } from "commander";
import chalk from "chalk";
import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";

export const pdfCommand = new Command("pdf");

pdfCommand
  .description("Ferramentas e utilitários nativos para documentos PDF");

pdfCommand
  .command("info <file>")
  .description("Exibe metadados e total de páginas de um arquivo PDF")
  .action(async (file: string) => {
    if (!fs.existsSync(file)) {
      console.log(chalk.red(`[ERRO] Arquivo '${file}' não encontrado.`));
      return;
    }

    try {
      const buffer = fs.readFileSync(file);
      const pdfDoc = await PDFDocument.load(buffer);
      console.log(chalk.bold.cyan(`\n--- Informações sobre: ${path.basename(file)} ---`));
      console.log(`  Total de Páginas: ${chalk.green(pdfDoc.getPageCount())}`);
      console.log(`  Título: ${chalk.yellow(pdfDoc.getTitle() || "Não especificado")}`);
      console.log(`  Autor: ${chalk.yellow(pdfDoc.getAuthor() || "Não especificado")}\n`);
    } catch (err: any) {
      console.log(chalk.red(`[ERRO] Falha ao ler PDF: ${err.message}`));
    }
  });

pdfCommand
  .command("merge <files...>")
  .option("-o, --output <outputFile>", "Nome do arquivo de saída", "merged_output.pdf")
  .description("Unifica múltiplos arquivos PDF em um único documento nativamente")
  .action(async (files: string[], options: { output: string }) => {
    if (files.length < 2) {
      console.log(chalk.yellow("[AVISO] Especifique pelo menos 2 arquivos PDF para unificar."));
      console.log(chalk.gray("Exemplo: thomas pdf merge doc1.pdf doc2.pdf -o final.pdf"));
      return;
    }

    console.log(chalk.cyan(`[INFO] Mesclando ${files.length} arquivos PDF...`));

    try {
      const mergedPdf = await PDFDocument.create();

      for (const file of files) {
        if (!fs.existsSync(file)) {
          console.log(chalk.red(`[ERRO] Arquivo '${file}' não encontrado, pulando...`));
          continue;
        }

        const buffer = fs.readFileSync(file);
        const pdf = await PDFDocument.load(buffer);
        const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        copiedPages.forEach((page) => mergedPdf.addPage(page));
        console.log(chalk.gray(`  - Adicionado '${path.basename(file)}' (${pdf.getPageCount()} páginas)`));
      }

      const pdfBytes = await mergedPdf.save();
      fs.writeFileSync(options.output, pdfBytes);

      console.log(chalk.bold.green(`\n[OK] PDF unificado com sucesso em: ${path.resolve(options.output)}\n`));
    } catch (err: any) {
      console.log(chalk.red(`[ERRO] Falha ao unificar PDFs: ${err.message}`));
    }
  });

pdfCommand
  .command("split <file>")
  .option("-o, --outdir <dir>", "Diretório para salvar as páginas", "./split_pages")
  .description("Divide cada página de um arquivo PDF em documentos individuais")
  .action(async (file: string, options: { outdir: string }) => {
    if (!fs.existsSync(file)) {
      console.log(chalk.red(`[ERRO] Arquivo '${file}' não encontrado.`));
      return;
    }

    console.log(chalk.cyan(`[INFO] Dividindo arquivo PDF '${file}'...`));

    try {
      const buffer = fs.readFileSync(file);
      const srcPdf = await PDFDocument.load(buffer);
      const totalPages = srcPdf.getPageCount();

      if (!fs.existsSync(options.outdir)) {
        fs.mkdirSync(options.outdir, { recursive: true });
      }

      const baseName = path.basename(file, path.extname(file));

      for (let i = 0; i < totalPages; i++) {
        const newPdf = await PDFDocument.create();
        const [copiedPage] = await newPdf.copyPages(srcPdf, [i]);
        newPdf.addPage(copiedPage);

        const newPdfBytes = await newPdf.save();
        const outFileName = path.join(options.outdir, `${baseName}_pagina_${i + 1}.pdf`);
        fs.writeFileSync(outFileName, newPdfBytes);
      }

      console.log(chalk.bold.green(`\n[OK] PDF dividido em ${totalPages} páginas em: ${path.resolve(options.outdir)}\n`));
    } catch (err: any) {
      console.log(chalk.red(`[ERRO] Falha ao dividir PDF: ${err.message}`));
    }
  });
