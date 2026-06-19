# SupportBot Local

Aplicativo desktop local/offline para suporte tecnico. Funcionarios podem importar procedimentos em PDF ou TXT e consultar uma central de conhecimento guiada, com filtros por produto, modulo e rotina.

## Stack

- Electron
- React
- Vite
- Node.js
- SQLite local com `sql.js`
- TailwindCSS
- `pdf-parse` para leitura de PDFs
- Busca local por titulo, palavras-chave, intencao e conteudo

## Regras de funcionamento

- Nao usa OpenAI API.
- Nao usa banco online.
- Nao usa servicos externos.
- Nao depende de internet depois que as dependencias foram instaladas.
- Os documentos e o historico ficam em um arquivo SQLite local, dentro da pasta de dados do aplicativo.

## Instalacao

```bash
npm.cmd install
```

Se o Electron nao tiver baixado corretamente, rode:

```bash
npm.cmd run fix:electron
```

## Rodar em desenvolvimento

```bash
npm.cmd run dev
```

Se a janela desktop nao abrir automaticamente, deixe esse primeiro comando aberto e, em outro Prompt de Comando na mesma pasta, rode:

```bash
npm.cmd run start:dev-window
```

Use a janela desktop que abrir, nao o endereco `localhost` do navegador.

## Gerar versao de producao

```bash
npm.cmd run build
npm.cmd start
```

## Gerar instalador `.exe` no Windows

```bash
npm.cmd run dist:win
```

O instalador sera criado na pasta `release/`.

Esse instalador nao exige Ollama, modelo de IA, servidor externo ou banco online. Ele entrega o SupportBot Local com busca e resposta estruturada local.

## Como usar

1. Abra o aplicativo.
2. Entre na aba **Documentos**.
3. Informe a **Base/Produto**, por exemplo `IdFace`, `IdClass`, `IdFlex` ou `RHID`.
4. Clique em **Importar arquivos** para selecionar PDFs/TXTs individuais, ou **Importar pasta** para importar todos os PDFs/TXTs de uma pasta e subpastas.
5. Volte para a aba **Consulta**.
6. Escolha a base: `IDFACE`, `IDFLEX`, `IDCLASS` ou `RHID`.
7. Busque uma rotina ou filtre por modulo.
8. Clique no procedimento desejado para visualizar resposta, passos e observacoes.

## Formato recomendado para TXT

Para respostas melhores, prefira importar procedimentos em TXT estruturado:

```text
MODULO: Funcionarios
TITULO: Cadastrar funcionario

PALAVRAS_CHAVE:
cadastrar funcionario; novo funcionario; incluir colaborador

INTENCAO:
Ensinar como cadastrar um funcionario no RHiD.

RESPOSTA_DIRETA:
Para cadastrar um funcionario, acesse Cadastros > Funcionarios.

PROCEDIMENTO:
1. Clique em Cadastros.
2. Acesse Funcionarios.
3. Clique em Adicionar.
4. Preencha as informacoes obrigatorias.
5. Clique em Salvar.

OBSERVACOES:
- Verifique se os dados obrigatorios foram preenchidos.
```

PDFs podem ser importados, mas arquivos TXT estruturados geram resultados mais confiaveis para suporte.

## Estrutura

```text
src/
  components/
  database/
  main/
  pages/
  renderer/
  services/
```

## Banco SQLite

Tabelas criadas automaticamente:

- `documents`: `id`, `name`, `path`, `content`, `category`, `page_count`, `created_at`
- `questions`: `id`, `question`, `answer`, `sources`, `category`, `created_at`

## Observacao sobre respostas

O aplicativo nao usa IA generativa. Ele funciona como uma central de procedimentos:

- mostra procedimentos clicaveis;
- separa conteudo por base e modulo;
- prioriza intencao, titulo, palavras-chave e conteudo;
- evita misturar assuntos diferentes;
- limita a resposta a 15 linhas;
- exibe resposta, procedimento e observacoes quando existirem.
