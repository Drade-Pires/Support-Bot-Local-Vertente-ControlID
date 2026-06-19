const MAX_RELATED_RESULTS = 3;
const MIN_RELEVANCE_SCORE = 18;
const TIE_MARGIN = 4;
const MAX_RESPONSE_LINES = 15;
const NOT_FOUND_MESSAGE =
  "Não encontrei essa informação na base de conhecimento importada. Recomendo consultar o manual oficial ou acionar o suporte responsável.";

export function createSearchService(database) {
  let cachedIndex = null;

  function buildIndex() {
    const documents = database.getAllDocumentsWithContent().map(prepareDocument);
    cachedIndex = { documents, documentCount: documents.length };
    return cachedIndex;
  }

  function getIndex() {
    return cachedIndex || buildIndex();
  }

  return {
    invalidate() {
      cachedIndex = null;
    },

    listProcedures(category, searchTerm = "") {
      const index = getIndex();
      const selectedCategory = normalizeCategory(category);
      const query = analyzeQuery(searchTerm);
      const documents = index.documents
        .filter((document) => normalizeCategory(document.category) === selectedCategory)
        .filter((document) => !document.isLowValueDocument);

      const ranked = documents
        .map((document) => {
          const result = rankDocument(document, query);
          return {
            ...result,
            score: query.terms.length > 0 ? result.score : 1
          };
        })
        .filter((result) => query.terms.length === 0 || result.score >= MIN_RELEVANCE_SCORE)
        .sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          return a.document.title.localeCompare(b.document.title, "pt-BR");
        });

      return ranked.slice(0, 24).map((result) => formatProcedureCard(result.document));
    },

    getProcedure(id, category) {
      const index = getIndex();
      const documentId = Number(id);
      const selectedCategory = normalizeCategory(category);
      const document = index.documents.find((item) => {
        return item.id === documentId && normalizeCategory(item.category) === selectedCategory;
      });

      if (!document || document.isLowValueDocument) {
        return {
          answer: NOT_FOUND_MESSAGE,
          procedure: null
        };
      }

      const query = analyzeQuery(document.title);
      return {
        answer: formatKnowledgeArticle(document, document.blocks[0] || document.content, query, selectedCategory),
        procedure: formatProcedureCard(document, true)
      };
    },

    answerQuestion(question, category) {
      const index = getIndex();
      const selectedCategory = normalizeCategory(category);

      if (index.documentCount === 0) {
        return {
          answer: "Nenhum documento cadastrado.\n\nImporte PDFs ou TXTs na aba Documentos.",
          sources: [],
          snippets: []
        };
      }

      if (!selectedCategory) {
        return {
          answer: "Selecione uma base antes de pesquisar: IDFACE, IDFLEX, IDCLASS ou RHID.",
          sources: [],
          snippets: []
        };
      }

      const scopedDocuments = index.documents.filter((document) => {
        return normalizeCategory(document.category) === selectedCategory;
      });

      if (scopedDocuments.length === 0) {
        return {
          answer: `Nenhum documento cadastrado para ${category}.\n\nImporte os arquivos dessa base na aba Documentos.`,
          sources: [],
          snippets: []
        };
      }

      const query = analyzeQuery(question);
      const ranked = scopedDocuments
        .map((document) => rankDocument(document, query))
        .filter((result) => result.score >= MIN_RELEVANCE_SCORE)
        .sort((a, b) => b.score - a.score);

      if (ranked.length === 0) {
        return {
          answer: NOT_FOUND_MESSAGE,
          sources: [],
          snippets: []
        };
      }

      const top = ranked[0];
      if (selectedCategory === "RHID" && !isStrongRhidMatch(top, query)) {
        return {
          answer: NOT_FOUND_MESSAGE,
          sources: [],
          snippets: []
        };
      }

      const exactTitleMatch = ranked.find((result) => {
        return normalizeText(result.document.title) === query.normalized;
      });

      if (exactTitleMatch) {
        return {
          answer: formatKnowledgeArticle(
            exactTitleMatch.document,
            exactTitleMatch.bestBlock,
            query,
            selectedCategory
          ),
          suggestions: [],
          sources: [],
          snippets: []
        };
      }

      const related = ranked
        .slice(1)
        .filter((result) => shouldShowAsRelated(top, result, query))
        .slice(0, MAX_RELATED_RESULTS - 1);

      if (related.length > 0) {
        const suggestions = [top, ...related].map((result) => ({
          title: result.document.title
        }));

        return {
          answer: formatRelatedResults(suggestions, selectedCategory),
          suggestions,
          sources: [],
          snippets: []
        };
      }

      return {
        answer: formatKnowledgeArticle(top.document, top.bestBlock, query, selectedCategory),
        suggestions: [],
        sources: [],
        snippets: []
      };
    }
  };
}

function prepareDocument(document) {
  const category = document.category || "Geral";
  const content = cleanText(document.content || "");
  const article = parseStructuredArticle(content);
  const title = article.title || extractTitle(document);
  const module = article.module || inferModule(document, title);
  const blocks = article.procedure.length
    ? [article.directAnswer, article.procedure.join("\n"), article.observations.join("\n")]
        .filter(Boolean)
        .concat(splitBlocks(content))
    : splitBlocks(content);

  return {
    id: document.id,
    title,
    module,
    category,
    path: document.path || "",
    content,
    article,
    isLowValueDocument: isLowValueDocument(title, content),
    normalizedTitle: normalizeText(`${category} ${title}`),
    normalizedKeywords: normalizeText(
      `${category} ${module} ${title} ${article.keywords} ${article.whenUse}`
    ),
    normalizedIntent: normalizeText(
      `${article.intent} ${article.whenUse} ${article.directAnswer} ${article.procedure.join(" ")}`
    ),
    normalizedContent: normalizeText(content),
    blocks
  };
}

function rankDocument(document, query) {
  const titleCoverage = coverage(query.terms, document.normalizedTitle);
  const keywordCoverage = coverage(query.terms, document.normalizedKeywords);
  const intentCoverage = coverage(query.terms, document.normalizedIntent);
  const contentCoverage = coverage(query.terms, document.normalizedContent);
  const bestBlock = findBestBlock(document.blocks, query);
  const intentMatch = matchesIntent(document, query, bestBlock.text);
  const intentConflict = conflictsWithIntent(document, query);

  let score = 0;
  if (intentMatch || intentCoverage >= 0.7) score += 100;
  score += titleCoverage * 80;
  score += keywordCoverage * 60;
  score += Math.max(contentCoverage, bestBlock.coverage) * 30;
  if (intentConflict) score -= 90;
  if (document.isLowValueDocument && !query.terms.includes("indice")) score -= 140;

  return {
    document,
    bestBlock: bestBlock.text,
    score,
    intentMatch
  };
}

function analyzeQuery(question) {
  const normalized = normalizeText(question);
  const rawTerms = normalized.split(" ").filter(Boolean);
  const terms = rawTerms
    .map(canonicalTerm)
    .filter((term) => term.length >= 3)
    .filter((term) => !STOP_WORDS.has(term));

  return {
    original: question,
    normalized,
    terms: Array.from(new Set(terms)),
    objectTerms: Array.from(
      new Set(terms.filter((term) => !Object.values(ACTION_GROUPS).flat().includes(term)))
    ),
    action: detectAction(normalized)
  };
}

function parseStructuredArticle(content) {
  const fields = {};
  let currentField = null;
  let currentValue = [];

  for (const rawLine of content.split(/\n+/)) {
    const line = rawLine.trim();
    const match = line.match(/^([A-Z0-9_\s-]{3,40})\s*:\s*(.*)$/i);
    const fieldName = match ? normalizeFieldName(match[1]) : "";

    if (fieldName && ARTICLE_FIELDS.has(fieldName)) {
      if (currentField) {
        fields[currentField] = currentValue.join("\n").trim();
      }
      currentField = fieldName;
      currentValue = [match[2] || ""];
      continue;
    }

    if (currentField) {
      currentValue.push(line);
    }
  }

  if (currentField) {
    fields[currentField] = currentValue.join("\n").trim();
  }

  return {
    title: toTitle(stripFieldPrefix(fields.titulo || "")),
    module: toTitle(fields.modulo || fields.modulo_do_sistema || ""),
    keywords: fields.palavras_chave || "",
    intent: fields.intencao || "",
    directAnswer: normalizeParagraph(fields.resposta_direta || ""),
    procedure: parseList(fields.procedimento || ""),
    observations: parseList(fields.observacoes || ""),
    whenUse: fields.quando_usar || "",
    source: fields.fonte || ""
  };
}

function formatProcedureCard(document, includeDetails = false) {
  const summary = document.article.directAnswer || extractShortSummary(document.content, document.title);
  const card = {
    id: document.id,
    title: document.title,
    module: document.module,
    category: document.category,
    summary
  };

  if (includeDetails) {
    card.observations = document.article.observations;
    card.procedure = document.article.procedure;
  }

  return card;
}

function extractShortSummary(content, title) {
  const titleText = normalizeText(title);
  const line = String(content || "")
    .split(/\n+|(?<=[.!?])\s+/)
    .map((item) => normalizeParagraph(stripFieldPrefix(item)))
    .find((item) => {
      return item.length >= 20 && normalizeText(item) !== titleText && !isGenericFieldLabel(item);
    });

  return line || "Procedimento tecnico disponivel para consulta.";
}

function matchesIntent(document, query, blockText = "") {
  if (!query.action) return false;
  const haystack = `${document.normalizedTitle} ${document.normalizedKeywords} ${
    document.normalizedIntent
  } ${normalizeText(blockText)}`;
  const hasAction = ACTION_GROUPS[query.action].some((term) => haystack.includes(term));
  const objectTerms = query.terms.filter((term) => !ACTION_GROUPS[query.action].includes(term));
  const hasObject = objectTerms.length === 0 || objectTerms.some((term) => haystack.includes(term));
  return hasAction && hasObject;
}

function conflictsWithIntent(document, query) {
  if (!query.action) return false;
  const haystack = document.normalizedTitle;
  return Object.entries(ACTION_GROUPS).some(([action, terms]) => {
    return action !== query.action && terms.some((term) => haystack.includes(term));
  });
}

function coverage(terms, text) {
  if (terms.length === 0 || !text) return 0;
  const matched = terms.filter((term) => text.includes(term)).length;
  return matched / terms.length;
}

function findBestBlock(blocks, query) {
  if (blocks.length === 0) {
    return { text: "", coverage: 0 };
  }

  return blocks
    .map((block) => ({
      text: block,
      coverage: coverage(query.terms, normalizeText(block))
    }))
    .sort((a, b) => b.coverage - a.coverage)[0];
}

function formatRelatedResults(suggestions, selectedCategory) {
  if (selectedCategory === "RHID") {
    return limitLines([
      "Resposta:",
      "Encontrei mais de um procedimento relacionado. Digite o numero da opcao desejada.",
      "",
      "Opcoes encontradas:",
      ...suggestions.map((suggestion, index) => `${index + 1}. ${suggestion.title}`)
    ]);
  }

  return limitLines([
    "Foram encontrados procedimentos relacionados:",
    "",
    ...suggestions.map((suggestion, index) => `${index + 1}. ${suggestion.title}`),
    "",
    "Digite o numero da opcao desejada para visualizar."
  ]);
}

function shouldShowAsRelated(top, candidate, query) {
  if (top.score - candidate.score > TIE_MARGIN) {
    return false;
  }

  if (query.action && top.intentMatch && !candidate.intentMatch) {
    return false;
  }

  const topObjectCoverage = coverage(query.objectTerms, top.document.normalizedTitle);
  const candidateObjectCoverage = coverage(query.objectTerms, candidate.document.normalizedTitle);
  return Math.abs(topObjectCoverage - candidateObjectCoverage) <= 0.01;
}

function isStrongRhidMatch(result, query) {
  if (result.intentMatch) return true;
  if (coverage(query.terms, result.document.normalizedTitle) >= 0.6) return true;
  if (coverage(query.terms, result.document.normalizedKeywords) >= 0.6) return true;
  if (coverage(query.terms, result.document.normalizedIntent) >= 0.75) return true;
  return false;
}

function formatKnowledgeArticle(document, bestBlock, query, selectedCategory) {
  if (selectedCategory === "RHID") {
    return formatRhidArticle(document, bestBlock, query);
  }

  if (document.article.procedure.length || document.article.directAnswer) {
    return formatStructuredArticle(document);
  }

  return formatLegacyArticle(document, bestBlock, query);
}

function formatRhidArticle(document, bestBlock, query) {
  const article = document.article;
  const lines = article.procedure.length
    ? []
    : extractUsefulLines(bestBlock || document.content, query).filter((line) => {
        return normalizeText(line) !== normalizeText(document.title);
      });
  const procedure = article.procedure.length
    ? article.procedure.slice(0, 7)
    : extractProcedure(lines).slice(0, 6);
  const observations = article.observations.length
    ? article.observations.slice(0, 2)
    : extractObservations(lines).slice(0, 2).map(stripListMarker);
  const directAnswer = article.directAnswer || extractAnswer(lines, procedure, observations);

  if (!directAnswer && procedure.length === 0) {
    return NOT_FOUND_MESSAGE;
  }

  const output = [];
  if (directAnswer) {
    output.push("Resposta:", directAnswer);
  }

  if (procedure.length > 0) {
    output.push("", "Como fazer:");
    output.push(...procedure.map((line, index) => `${index + 1}. ${stripListMarker(line)}`));
  }

  if (observations.length > 0) {
    output.push("", "Observação:", observations.map(stripListMarker).join(" "));
  }

  return limitLines(output);
}

function formatStructuredArticle(document) {
  const output = [document.title];

  if (document.article.directAnswer) {
    output.push("RESPOSTA", document.article.directAnswer);
  }

  if (document.article.procedure.length > 0) {
    output.push("PROCEDIMENTO");
    output.push(...document.article.procedure.slice(0, 10).map((line, index) => `${index + 1}. ${line}`));
  }

  const remaining = MAX_RESPONSE_LINES - output.length - 1;
  if (remaining > 1 && document.article.observations.length > 0) {
    output.push("OBSERVACOES");
    output.push(...document.article.observations.slice(0, remaining - 1).map((line) => `- ${line}`));
  }

  return limitLines(output);
}

function formatLegacyArticle(document, bestBlock, query) {
  const lines = extractUsefulLines(bestBlock || document.content, query).filter((line) => {
    return normalizeText(line) !== normalizeText(document.title);
  });
  const observations = extractObservations(lines);
  const procedureLimit = observations.length > 0 ? 6 : 8;
  const procedure = extractProcedure(lines).slice(0, procedureLimit);
  const answer = extractAnswer(lines, procedure, observations);
  const output = [document.title];

  if (answer) {
    output.push("RESPOSTA", answer);
  }

  if (procedure.length > 0) {
    output.push("PROCEDIMENTO");
    output.push(...procedure.map((line, index) => `${index + 1}. ${stripListMarker(line)}`));
  }

  if (observations.length > 0) {
    output.push("OBSERVACOES");
    output.push(...observations.map((line) => `- ${stripListMarker(line)}`));
  }

  return limitLines(output);
}

function extractUsefulLines(text, query) {
  const rawLines = text
    .split(/\n+|(?<=[.!?;:])\s+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map(normalizeDisplayLine)
    .filter((line) => line.length >= 8);

  const queryLines = rawLines.filter((line) => {
    const normalized = normalizeText(line);
    return (
      query.terms.some((term) => normalized.includes(term)) ||
      isProcedureLine(line) ||
      isObservationLine(line)
    );
  });

  const selected = queryLines.length > 0 ? queryLines : rawLines;
  return selected.slice(0, 14);
}

function extractAnswer(lines, procedure, observations) {
  const used = new Set([...procedure, ...observations]);
  const answer = lines.find((line) => !used.has(line) && !isHeading(line));
  return answer ? stripListMarker(answer) : "";
}

function extractProcedure(lines) {
  const procedure = lines.filter((line) => isProcedureLine(line) && !isObservationLine(line));
  if (procedure.length > 0) {
    return procedure.slice(0, 8);
  }

  return lines.filter((line) => !isObservationLine(line) && !isHeading(line)).slice(0, 6);
}

function extractObservations(lines) {
  return lines.filter(isObservationLine).slice(0, 4);
}

function splitBlocks(content) {
  return content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => block.length >= 40);
}

function extractTitle(document) {
  const firstHeading = String(document.content || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .map(stripFieldPrefix)
    .find((line) => {
      return (
        line.length >= 4 &&
        line.length <= 80 &&
        !/[.!?]$/.test(line) &&
        !isGenericFieldLabel(line) &&
        !isIndexTitle(line)
      );
    });

  if (firstHeading) {
    return toTitle(firstHeading);
  }

  return toTitle(stripFieldPrefix(String(document.name || "Documento").replace(/\.[^.]+$/, "")));
}

function inferModule(document, title) {
  const source = normalizeText(`${document.path || ""} ${document.name || ""} ${title}`);
  const modules = [
    ["Funcionarios", ["funcionario", "funcionarios", "colaborador", "colaboradores"]],
    ["Ponto", ["ponto", "marcacao", "batida", "espelho"]],
    ["Biometria", ["biometria", "biometrico", "digital", "face", "facial"]],
    ["Usuarios", ["usuario", "usuarios", "administrador", "senha", "permissao"]],
    ["Relatorios", ["relatorio", "relatorios", "exportar", "csv"]],
    ["Mobile", ["mobile", "celular", "app", "aplicativo"]],
    ["Equipamentos", ["equipamento", "rep", "relogio", "terminal", "idface", "idclass", "idflex"]],
    ["Configuracoes", ["configuracao", "parametro", "parametrizacao", "horario", "departamento"]]
  ];

  const match = modules.find(([, terms]) => terms.some((term) => source.includes(term)));
  return match?.[0] || "Geral";
}

function parseList(text) {
  return String(text || "")
    .split(/\n+/)
    .map((line) => stripListMarker(line))
    .map(normalizeParagraph)
    .filter(Boolean);
}

function normalizeParagraph(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function normalizeDisplayLine(line) {
  return stripFieldPrefix(line).replace(/\s+/g, " ").replace(/\s+([.,;:!?])/g, "$1").trim();
}

function stripFieldPrefix(text) {
  return String(text)
    .replace(/^\s*(?:titulo|título|title)\s*[:：-]\s*/i, "")
    .replace(
      /^\s*(?:modulo|módulo|modulo_do_sistema|palavras_chave|palavras-chave|intencao|intenção|resposta_direta|resposta|procedimento|observacoes|observações|quando_usar|fonte)\s*[:：-]?\s*/i,
      ""
    )
    .trim();
}

function isGenericFieldLabel(text) {
  const normalized = normalizeText(text);
  return ARTICLE_FIELDS.has(normalized) || ["titulo", "title"].includes(normalized);
}

function isIndexTitle(text) {
  const normalized = normalizeText(text);
  return (
    normalized.includes("indice") ||
    normalized.includes("base de conhecimento") ||
    normalized.includes("sumario")
  );
}

function isLowValueDocument(title, content) {
  const normalizedContent = normalizeText(String(content || "").slice(0, 1200));
  return (
    isGenericFieldLabel(title) ||
    isIndexTitle(title) ||
    (normalizedContent.includes("base de conhecimento") && normalizedContent.includes("indice"))
  );
}

function stripListMarker(line) {
  return String(line)
    .replace(/^[-*•\s]+/, "")
    .replace(/^\d+[.)]\s*/, "")
    .trim();
}

function isProcedureLine(line) {
  const normalized = normalizeText(line);
  return (
    /^\s*(?:[-*]|\d+[.)])\s+/.test(line) ||
    PROCEDURE_TERMS.some((term) => normalized.startsWith(term) || normalized.includes(` ${term} `))
  );
}

function isObservationLine(line) {
  const normalized = normalizeText(line);
  return OBSERVATION_TERMS.some((term) => normalized.includes(term));
}

function isHeading(line) {
  return line.length <= 60 && !/[.!?]$/.test(line) && line === line.toUpperCase();
}

function limitLines(lines) {
  return lines.slice(0, MAX_RESPONSE_LINES).join("\n").trim();
}

function cleanText(text) {
  return text.replace(/\r/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

function normalizeText(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_/-]/g, " ")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeCategory(category) {
  return normalizeText(category).replace(/\s+/g, "").toUpperCase();
}

function normalizeFieldName(text) {
  return normalizeText(text).replace(/\s+/g, "_");
}

function canonicalTerm(term) {
  const normalized = normalizeText(term);
  return TERM_ALIASES[normalized] || normalized;
}

function detectAction(normalizedQuestion) {
  return Object.entries(ACTION_GROUPS).find(([, terms]) => {
    return terms.some((term) => normalizedQuestion.includes(term));
  })?.[0];
}

function toTitle(text) {
  return String(text)
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("pt-BR")
    .replace(/(^|\s)\S/g, (match) => match.toLocaleUpperCase("pt-BR"));
}

const ARTICLE_FIELDS = new Set([
  "titulo",
  "modulo",
  "modulo_do_sistema",
  "palavras_chave",
  "intencao",
  "resposta_direta",
  "procedimento",
  "observacoes",
  "quando_usar",
  "fonte"
]);

const ACTION_GROUPS = {
  cadastro: ["cadastro", "cadastrar", "adicionar", "incluir", "criar", "novo", "inserir"],
  edicao: ["editar", "alterar", "modificar", "atualizar"],
  exclusao: ["excluir", "remover", "apagar", "deletar"],
  consulta: ["consultar", "buscar", "pesquisar", "visualizar", "ver"],
  configuracao: ["configurar", "configuracao", "parametrizar", "habilitar"],
  geracao: ["gerar", "emitir", "geracao", "gerando"],
  instalacao: ["instalar", "instalacao", "atualizar"],
  erro: ["erro", "falha", "problema", "corrigir", "resolver"]
};

const TERM_ALIASES = {
  administradores: "administrador",
  cadastrando: "cadastro",
  cadastrar: "cadastro",
  cadastros: "cadastro",
  adiciona: "adicionar",
  adicionando: "adicionar",
  criando: "criar",
  inserir: "inserir",
  inserindo: "inserir",
  usuarios: "usuario",
  credenciais: "credencial",
  espelhos: "espelho",
  faces: "face",
  gerando: "gerar",
  cartoes: "cartao",
  horarios: "horario",
  pontos: "ponto",
  departamentos: "departamento"
};

const PROCEDURE_TERMS = [
  "acesse",
  "abra",
  "clique",
  "cadastre",
  "configure",
  "digite",
  "entre",
  "informe",
  "marque",
  "preencha",
  "pressione",
  "salve",
  "selecione",
  "toque",
  "gere",
  "emita",
  "verifique",
  "vincule"
];

const OBSERVATION_TERMS = [
  "atencao",
  "deve",
  "devem",
  "importante",
  "maximo",
  "minimo",
  "nao",
  "obrigatorio",
  "permitido",
  "prevalecer",
  "unico"
];

const STOP_WORDS = new Set([
  "a",
  "ao",
  "aos",
  "as",
  "como",
  "com",
  "da",
  "das",
  "de",
  "do",
  "dos",
  "e",
  "em",
  "na",
  "nas",
  "no",
  "nos",
  "o",
  "os",
  "ou",
  "para",
  "por",
  "que",
  "um",
  "uma"
]);
