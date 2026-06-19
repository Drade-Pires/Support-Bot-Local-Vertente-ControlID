import fs from "node:fs/promises";
import path from "node:path";
import pdfParse from "pdf-parse/lib/pdf-parse.js";

export function createDocumentService(database) {
  return {
    async importDocuments(filePaths, category = "Geral") {
      const imported = [];
      const errors = [];
      const normalizedCategory = normalizeCategory(category);

      for (const filePath of filePaths) {
        try {
          const extracted = await extractContent(filePath);
          if (!extracted.content.trim()) {
            throw new Error("O arquivo nao possui texto extraivel.");
          }

          const name = path.basename(filePath);
          const info = database.addDocument({
            name,
            path: filePath,
            content: normalizeText(extracted.content),
            category: normalizedCategory,
            pageCount: extracted.pageCount
          });

          imported.push({
            id: info.lastInsertRowid,
            name,
            path: filePath
          });
        } catch (error) {
          errors.push({
            path: filePath,
            message: error.message || "Falha ao importar documento."
          });
        }
      }

      return { imported, errors };
    },

    async importFolder(folderPath, category = "Geral") {
      const filePaths = await findSupportedFiles(folderPath);
      if (filePaths.length === 0) {
        return {
          imported: [],
          errors: [
            {
              path: folderPath,
              message: "Nenhum PDF ou TXT encontrado nesta pasta."
            }
          ]
        };
      }

      return this.importDocuments(filePaths, category);
    },

    listDocuments() {
      return database.listDocuments();
    },

    deleteDocument(id) {
      return database.deleteDocument(id);
    }
  };
}

async function findSupportedFiles(folderPath) {
  const entries = await fs.readdir(folderPath, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(folderPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await findSupportedFiles(fullPath)));
      continue;
    }

    if (entry.isFile() && [".pdf", ".txt"].includes(path.extname(entry.name).toLowerCase())) {
      files.push(fullPath);
    }
  }

  return files;
}

async function extractContent(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const buffer = await fs.readFile(filePath);

  if (extension === ".pdf") {
    const parsed = await pdfParse(buffer);
    return {
      content: parsed.text || "",
      pageCount: parsed.numpages || 1
    };
  }

  if (extension === ".txt") {
    return {
      content: buffer.toString("utf8"),
      pageCount: 1
    };
  }

  throw new Error("Formato nao suportado. Use PDF ou TXT.");
}

function normalizeText(text) {
  return text
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizeCategory(category) {
  const cleanCategory = String(category || "").trim();
  return cleanCategory || "Geral";
}
