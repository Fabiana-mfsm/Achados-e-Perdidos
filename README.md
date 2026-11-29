# 🎒 Achados & Perdidos do Campus — UNEX

> API REST + interface web para registrar objetos **perdidos**, **encontrados** e **devolvidos** dentro da faculdade, facilitando a devolução ao dono.

**Disciplina:** Desenvolvimento de API's — 4º semestre, Sistemas de Informação (noturno)
**Instituição:** Centro Universitário de Excelência (UNEX)
**Atividade:** OAT2 – Parte B – 2026.2 · **Projeto escolhido:** Projeto 2 — *Achados & Perdidos do Campus*
**Docente:** Ramon da Paixão Muricy · **Apresentação:** 30/11/2026

**Integrantes do trio:**

| Nome | Responsabilidade principal |
|------|----------------------------|
| _Nome do integrante 1_ | _ex.: back-end (rotas e regras de negócio)_ |
| _Nome do integrante 2_ | _ex.: banco de dados e deploy_ |
| _Nome do integrante 3_ | _ex.: front-end (HTML/CSS/JS)_ |

---

## 📑 Sumário

1. [Descrição do projeto](#1-descrição-do-projeto)
2. [Funcionalidades](#2-funcionalidades)
3. [Tecnologias utilizadas](#3-tecnologias-utilizadas)
4. [Estrutura de pastas](#4-estrutura-de-pastas)
5. [Pré-requisitos](#5-pré-requisitos)
6. [Instalação e execução](#6-instalação-e-execução)
7. [Variáveis de ambiente](#7-variáveis-de-ambiente)
8. [Banco de dados (MongoDB Atlas)](#8-banco-de-dados-mongodb-atlas)
9. [Modelagem dos dados](#9-modelagem-dos-dados)
10. [Regras de negócio e validações](#10-regras-de-negócio-e-validações)
11. [Documentação da API (endpoints)](#11-documentação-da-api-endpoints)
12. [Códigos de status HTTP](#12-códigos-de-status-http)
13. [Como o `server.js` funciona](#13-como-o-serverjs-funciona)
14. [Interface web (front-end)](#14-interface-web-front-end)
15. [Segurança](#15-segurança)
16. [Como testar a API](#16-como-testar-a-api)
17. [Roteiro de demonstração](#17-roteiro-de-demonstração-apresentação)
18. [Publicação (deploy) — diferencial](#18-publicação-deploy--diferencial)
19. [Solução de problemas](#19-solução-de-problemas)
20. [Checklist dos requisitos da atividade](#20-checklist-dos-requisitos-da-atividade)

---

## 1. Descrição do projeto

Dentro de um campus universitário é comum alguém esquecer uma garrafa na cantina, um crachá na sala de aula ou um carregador na biblioteca. Hoje isso costuma ser resolvido com grupos de mensagens ou cartazes, o que dificulta a devolução.

O **Achados & Perdidos do Campus** é um *mural digital*: qualquer pessoa pode cadastrar um objeto que **encontrou** ou que **perdeu**, informando a categoria (eletrônicos, documentos, roupas…), o local do campus (bloco, sala, cantina…) e detalhes de onde ele ficou. Quando o dono aparece, o item é marcado como **devolvido**, registrando **quem retirou** e **quando**.

O sistema é composto por:

- **Back-end:** API REST em Node.js + Express, com regras de negócio e validações.
- **Banco de dados:** MongoDB Atlas (nuvem), garantindo que os dados continuem disponíveis **mesmo após reiniciar o servidor**.
- **Front-end:** página web (HTML + CSS + JavaScript puro) que consome a própria API com `fetch` e manipula o DOM, construída com o princípio **mobile first**.

> O servidor Express é o **intermediário REST**: o front-end nunca acessa o banco diretamente. Toda leitura/gravação passa pela API, que valida, aplica as regras e só então fala com o MongoDB.

---

## 2. Funcionalidades

**Itens (mural)**
- Cadastrar item como *perdido* ou *encontrado*, com descrição, categoria, local, detalhes do local e data.
- Listar itens em **cards**, mais recentes primeiro.
- **Filtrar** por situação (encontrado / perdido / devolvido) e por categoria.
- Editar um item (exceto se já foi devolvido).
- **Devolver** um item, registrando quem retirou e a data/hora da devolução.
- Excluir um item.
- Painel de estatísticas: total, encontrados, perdidos e devolvidos.

**Categorias e Locais (gerenciados em uma gaveta lateral)**
- Botão **“Gerenciar Categorias e Locais”** no cabeçalho abre uma **gaveta lateral** (*drawer*) com **abas** (Categorias | Locais).
- Em cada aba: botão **“+ Nova …”** e uma lista compacta com **Editar** e **Excluir**.
- Criar, editar e confirmar exclusão acontecem em um **modal centralizado** que abre **por cima** da gaveta.
- Ao salvar/excluir, a lista da gaveta, os `<select>` do formulário e o filtro do mural são atualizados na hora.

**Experiência de uso**
- Interface responsiva (mobile first), com avisos de sucesso/erro.
- `ESC` e clique no fundo escuro fecham primeiro o modal e depois a gaveta.
- Navegação por teclado (o foco fica preso dentro da gaveta/modal) e atributos ARIA.

---

## 3. Tecnologias utilizadas

| Camada | Tecnologia | Para que serve |
|--------|-----------|----------------|
| Runtime | **Node.js** (≥ 20.19) | Executa o JavaScript no servidor |
| Framework | **Express 5** | Rotas, middlewares e arquivos estáticos |
| Banco | **MongoDB Atlas** | Banco NoSQL em nuvem (produção) |
| ODM | **Mongoose 9** | Schemas, validação e consultas ao MongoDB |
| Configuração | **dotenv** | Carrega o arquivo `.env` em `process.env` |
| Integração | **cors** | Libera chamadas de outras origens à API |
| Front-end | HTML5, CSS3, JavaScript (ES2020+) | Interface, `fetch` e DOM |
| Fonte | Google Fonts — *Plus Jakarta Sans* | Identidade visual |

O projeto usa **módulos ES** (`"type": "module"` no `package.json`), por isso os arquivos usam `import`/`export` em vez de `require`.

---

## 4. Estrutura de pastas

```
achados-e-perdidos/
├── public/                    # Front-end (servido pelo Express)
│   ├── index.html             # Estrutura da página, gaveta e modal
│   ├── css/
│   │   └── style.css          # Estilos (mobile first, @media min-width)
│   └── js/
│       └── app.js             # Lógica do front: fetch + DOM
├── src/
│   ├── config/
│   │   └── db.js              # Conexão com o MongoDB Atlas
│   └── models/
│       ├── Categoria.js       # Schema da coleção "categorias"
│       ├── Local.js           # Schema da coleção "locais"
│       └── Item.js            # Schema da coleção "itens"
├── .env                       # Credenciais REAIS (NÃO vai para o GitHub)
├── .env.example               # Modelo das variáveis necessárias
├── .gitignore                 # Arquivos ignorados pelo Git
├── package.json               # Dependências e scripts
├── package-lock.json          # Versões exatas instaladas
├── requests.http              # Coleção de testes da API
├── server.js                  # Servidor Express + todas as rotas
└── README.md                  # Este arquivo
```

---

## 5. Pré-requisitos

- [Node.js](https://nodejs.org/) **20.19 ou superior** (confira com `node -v`)
- npm (já vem com o Node)
- Conta gratuita no [MongoDB Atlas](https://www.mongodb.com/atlas)
- [Git](https://git-scm.com/)
- *(opcional)* VS Code com a extensão **REST Client** para usar o `requests.http`

---

## 6. Instalação e execução

```bash
# 1. Clone o repositório
git clone <URL-DO-REPOSITORIO>
cd achados-e-perdidos

# 2. Instale as dependências (cria a pasta node_modules)
npm install

# 3. Crie o arquivo .env a partir do modelo
cp .env.example .env        # no Windows (cmd): copy .env.example .env

# 4. Abra o .env e preencha MONGODB_URI com a sua string de conexão
#    (veja a seção 8)

# 5. Inicie o servidor
npm start                   # execução normal
# ou
npm run dev                 # reinicia sozinho ao salvar arquivos
```

Se tudo estiver certo, o terminal exibirá:

```
Conectado ao MongoDB Atlas com sucesso!
Servidor rodando em http://localhost:3000
```

Abra **http://localhost:3000** no navegador. A API responde em **http://localhost:3000/api**.

| Script | Comando executado | Uso |
|--------|-------------------|-----|
| `npm start` | `node server.js` | Produção / apresentação |
| `npm run dev` | `node --watch server.js` | Desenvolvimento (reinício automático) |

---

## 7. Variáveis de ambiente

As credenciais **nunca** ficam no código nem no GitHub. Elas ficam no arquivo `.env`, que está listado no `.gitignore`. O arquivo `.env.example` mostra quais variáveis são necessárias:

```env
PORT=3000
MONGODB_URI=mongodb+srv://<usuario>:<senha>@<cluster>.mongodb.net/achados_perdidos?retryWrites=true&w=majority
```

| Variável | Obrigatória | Descrição |
|----------|:-----------:|-----------|
| `PORT` | Não (padrão `3000`) | Porta em que o servidor escuta. Serviços de hospedagem definem automaticamente. |
| `MONGODB_URI` | **Sim** | String de conexão do MongoDB Atlas, com usuário, senha e nome do banco (`achados_perdidos`). |

> ⚠️ Se a senha tiver caracteres especiais (`@`, `#`, `/`, `:`), é preciso codificá-los (ex.: `@` → `%40`) ou criar uma senha só com letras e números.

---

## 8. Banco de dados (MongoDB Atlas)

Passo a passo para criar o banco em produção:

1. Acesse o Atlas e crie um **cluster gratuito (M0)**.
2. Em **Database Access**, crie um usuário com senha e permissão de leitura/escrita.
3. Em **Network Access**, adicione o IP `0.0.0.0/0` (libera qualquer IP — necessário para hospedagens como o Render) ou apenas o seu IP.
4. Em **Database → Connect → Drivers**, copie a *connection string* e cole em `MONGODB_URI`, trocando `<usuario>` e `<senha>` e acrescentando o nome do banco (`/achados_perdidos`) antes do `?`.
5. As coleções (`categorias`, `locais`, `itens`) são **criadas automaticamente** pelo Mongoose no primeiro cadastro.

**Prova de persistência:** cadastre um item pela interface, abra o painel do Atlas (**Browse Collections**) e veja o documento gravado; depois reinicie o servidor (`Ctrl+C` e `npm start`) — os dados continuam lá.

---

## 9. Modelagem dos dados

### Relacionamento entre as coleções

```mermaid
erDiagram
    CATEGORIA ||--o{ ITEM : "classifica"
    LOCAL     ||--o{ ITEM : "abriga"

    CATEGORIA {
        ObjectId _id
        String nome "único, obrigatório"
    }
    LOCAL {
        ObjectId _id
        String nome "único, obrigatório"
        String referencia "opcional"
    }
    ITEM {
        ObjectId _id
        String descricao "obrigatório"
        ObjectId categoria "ref Categoria"
        ObjectId local "ref Local"
        String detalheLocal
        Date data
        String status "perdido | encontrado | devolvido"
        String retiradoPor
        Date dataDevolucao
    }
```

Cada **Item** pertence a **uma** Categoria e a **um** Local (relacionamento 1:N). Todas as coleções usam `timestamps: true`, então o Mongoose adiciona `createdAt` e `updatedAt` automaticamente.

### Categoria (`src/models/Categoria.js`)

| Campo | Tipo | Regras |
|-------|------|--------|
| `nome` | String | obrigatório, `trim`, **único** |

### Local (`src/models/Local.js`)

| Campo | Tipo | Regras |
|-------|------|--------|
| `nome` | String | obrigatório, `trim`, **único** |
| `referencia` | String | opcional, `trim`, padrão `""` (ponto de referência) |

### Item (`src/models/Item.js`)

| Campo | Tipo | Regras |
|-------|------|--------|
| `descricao` | String | obrigatório, `trim` |
| `categoria` | ObjectId → `Categoria` | obrigatório |
| `local` | ObjectId → `Local` | obrigatório |
| `detalheLocal` | String | opcional, padrão `""` |
| `data` | Date | padrão: data/hora atual |
| `status` | String | `perdido`, `encontrado` ou `devolvido` (padrão `encontrado`) |
| `retiradoPor` | String | preenchido só na devolução (padrão `null`) |
| `dataDevolucao` | Date | preenchido só na devolução (padrão `null`) |

### Conexão (`src/config/db.js`)

Exporta `conectarBanco()`, que chama `mongoose.connect(process.env.MONGODB_URI)`. Em caso de falha, exibe a mensagem de erro e encerra o processo com `process.exit(1)` — assim o servidor nunca sobe “sem banco”.

---

## 10. Regras de negócio e validações

### Regras exigidas pelo professor

| # | Regra | Resposta |
|---|-------|----------|
| 1 | Um item **já devolvido não pode ser editado** (`PUT /api/itens/:id`) | **409 Conflict** |
| 2 | Um item **já devolvido não pode ser devolvido novamente** (`PATCH …/devolver`) | **409 Conflict** |
| 3 | **Não é possível excluir uma categoria** que tenha itens vinculados | **409 Conflict** |

### Regras adicionais implementadas

- Não é possível excluir um **local** com itens vinculados (409).
- Nomes de categoria e de local são **únicos** (409 se duplicar).
- Um item novo só pode nascer como `perdido` ou `encontrado`; para `devolvido` é obrigatório usar a rota de devolução (400).
- A devolução exige o nome de quem retirou (`retiradoPor`) e grava a data/hora automaticamente.
- Categoria e local informados em um item **precisam existir** no banco (404 se não existirem).
- Edição de item aceita **atualização parcial**: campos não enviados mantêm o valor atual.

### Validações do corpo (body) e dos parâmetros

- **IDs inválidos** (não são ObjectId) → 400, antes de consultar o banco.
- Textos obrigatórios não podem ser vazios nem só espaços (`textoValido`).
- Campos de texto opcionais devem ser realmente texto (impede enviar número/objeto).
- `data` precisa ser uma data válida.
- Filtro `?status=` só aceita `perdido`, `encontrado` ou `devolvido`; `?categoria=` precisa ser um ID válido.
- JSON malformado no corpo → 400 (em vez de 500).
- Requisição **sem corpo** em rota que exige corpo → 400 (middleware que garante `req.body = {}` no Express 5).

---

## 11. Documentação da API (endpoints)

**URL base:** `http://localhost:3000/api` · **Formato:** JSON (`Content-Type: application/json`)

> Os `_id` abaixo são exemplos. Os campos `createdAt`, `updatedAt` e `__v` são gerados automaticamente pelo Mongoose.

### Resumo

| Método | Rota | Descrição | Sucesso |
|--------|------|-----------|:-------:|
| GET | `/api/categorias` | Lista categorias (ordem alfabética) | 200 |
| GET | `/api/categorias/:id` | Busca categoria por ID | 200 |
| POST | `/api/categorias` | Cria categoria | 201 |
| PUT | `/api/categorias/:id` | Atualiza categoria | 200 |
| DELETE | `/api/categorias/:id` | Exclui categoria (409 se tiver itens) | 204 |
| GET | `/api/locais` | Lista locais (ordem alfabética) | 200 |
| GET | `/api/locais/:id` | Busca local por ID | 200 |
| POST | `/api/locais` | Cria local | 201 |
| PUT | `/api/locais/:id` | Atualiza local | 200 |
| DELETE | `/api/locais/:id` | Exclui local (409 se tiver itens) | 204 |
| GET | `/api/itens` | Lista itens, com filtros `?status=` e `?categoria=` | 200 |
| GET | `/api/itens/:id` | Busca item por ID | 200 |
| POST | `/api/itens` | Cadastra item | 201 |
| PUT | `/api/itens/:id` | Edita item (409 se já devolvido) | 200 |
| PATCH | `/api/itens/:id/devolver` | Registra a devolução (409 se já devolvido) | 200 |
| DELETE | `/api/itens/:id` | Exclui item | 204 |

### 11.1 Categorias

#### `GET /api/categorias`
Lista todas as categorias em ordem alfabética.

**Resposta 200**
```json
[
  { "_id": "665f1a2b3c4d5e6f7a8b9c01", "nome": "Documentos",  "createdAt": "2026-11-20T14:00:00.000Z", "updatedAt": "2026-11-20T14:00:00.000Z", "__v": 0 },
  { "_id": "665f1a2b3c4d5e6f7a8b9c02", "nome": "Eletrônicos", "createdAt": "2026-11-20T14:01:00.000Z", "updatedAt": "2026-11-20T14:01:00.000Z", "__v": 0 }
]
```

#### `GET /api/categorias/:id`
**Parâmetro de rota:** `id` — ObjectId da categoria.

**Resposta 200**
```json
{ "_id": "665f1a2b3c4d5e6f7a8b9c02", "nome": "Eletrônicos", "createdAt": "2026-11-20T14:01:00.000Z", "updatedAt": "2026-11-20T14:01:00.000Z", "__v": 0 }
```
**Erros:** `400` `{ "erro": "ID inválido." }` · `404` `{ "erro": "Categoria não encontrada." }`

#### `POST /api/categorias`
**Corpo**
```json
{ "nome": "Eletrônicos" }
```
**Resposta 201**
```json
{ "_id": "665f1a2b3c4d5e6f7a8b9c02", "nome": "Eletrônicos", "createdAt": "2026-11-20T14:01:00.000Z", "updatedAt": "2026-11-20T14:01:00.000Z", "__v": 0 }
```
**Erros:** `400` `{ "erro": "O nome da categoria é obrigatório." }` · `409` `{ "erro": "Já existe uma categoria com esse nome." }`

#### `PUT /api/categorias/:id`
**Corpo**
```json
{ "nome": "Eletrônicos e Acessórios" }
```
**Resposta 200** — categoria já atualizada.
**Erros:** `400` (ID ou nome inválido) · `404` `{ "erro": "Categoria não encontrada." }` · `409` (nome duplicado)

#### `DELETE /api/categorias/:id`
**Resposta 204** — sem corpo.
**Erros:** `400` (ID inválido) · `404` (não encontrada) ·
`409`
```json
{ "erro": "Não é possível excluir esta categoria pois existem itens vinculados a ela." }
```

### 11.2 Locais

#### `GET /api/locais`
**Resposta 200**
```json
[
  { "_id": "665f1a2b3c4d5e6f7a8b9d01", "nome": "Cantina", "referencia": "Térreo, ao lado da biblioteca", "createdAt": "2026-11-20T14:05:00.000Z", "updatedAt": "2026-11-20T14:05:00.000Z", "__v": 0 }
]
```

#### `GET /api/locais/:id`
**Resposta 200** — objeto do local. **Erros:** `400` · `404` `{ "erro": "Local não encontrado." }`

#### `POST /api/locais`
**Corpo** (`referencia` é opcional)
```json
{ "nome": "Cantina", "referencia": "Térreo, ao lado da biblioteca" }
```
**Resposta 201**
```json
{ "_id": "665f1a2b3c4d5e6f7a8b9d01", "nome": "Cantina", "referencia": "Térreo, ao lado da biblioteca", "createdAt": "2026-11-20T14:05:00.000Z", "updatedAt": "2026-11-20T14:05:00.000Z", "__v": 0 }
```
**Erros:** `400` `{ "erro": "O nome do local é obrigatório." }` ou `{ "erro": "A referência deve ser um texto." }` · `409` `{ "erro": "Já existe um local com esse nome." }`

#### `PUT /api/locais/:id`
**Corpo**
```json
{ "nome": "Cantina Central", "referencia": "Térreo" }
```
**Resposta 200** — local atualizado. **Erros:** `400` · `404` · `409`

#### `DELETE /api/locais/:id`
**Resposta 204.** **Erros:** `400` · `404` ·
`409`
```json
{ "erro": "Não é possível excluir este local pois existem itens vinculados a ele." }
```

### 11.3 Itens

#### `GET /api/itens`
Lista os itens, **mais recentes primeiro**. Aceita **filtros por query string** (combináveis):

| Parâmetro | Valores | Exemplo |
|-----------|---------|---------|
| `status` | `perdido`, `encontrado`, `devolvido` | `/api/itens?status=encontrado` |
| `categoria` | ID de uma categoria | `/api/itens?categoria=665f1a2b3c4d5e6f7a8b9c02` |
| ambos | — | `/api/itens?status=encontrado&categoria=665f1a2b3c4d5e6f7a8b9c02` |

**Resposta 200** (categoria e local já vêm “populados” com seus dados)
```json
[
  {
    "_id": "665f1a2b3c4d5e6f7a8b9e01",
    "descricao": "Garrafa térmica azul",
    "categoria": { "_id": "665f1a2b3c4d5e6f7a8b9c02", "nome": "Eletrônicos" },
    "local":     { "_id": "665f1a2b3c4d5e6f7a8b9d01", "nome": "Cantina", "referencia": "Térreo, ao lado da biblioteca" },
    "detalheLocal": "Em cima da mesa 4",
    "data": "2026-11-20T14:10:00.000Z",
    "status": "encontrado",
    "retiradoPor": null,
    "dataDevolucao": null,
    "createdAt": "2026-11-20T14:10:00.000Z",
    "updatedAt": "2026-11-20T14:10:00.000Z",
    "__v": 0
  }
]
```
**Erros:** `400` `{ "erro": "Status inválido. Use: perdido, encontrado, devolvido." }` · `400` `{ "erro": "ID de categoria inválido no filtro." }`

#### `GET /api/itens/:id`
**Resposta 200** — um item no mesmo formato acima. **Erros:** `400` `{ "erro": "ID inválido." }` · `404` `{ "erro": "Item não encontrado." }`

#### `POST /api/itens`
**Corpo**

| Campo | Obrigatório | Observação |
|-------|:-----------:|------------|
| `descricao` | Sim | texto não vazio |
| `categoria` | Sim | ID de uma categoria existente |
| `local` | Sim | ID de um local existente |
| `detalheLocal` | Não | texto |
| `data` | Não | data válida (padrão: agora) |
| `status` | Não | `perdido` ou `encontrado` (padrão `encontrado`) |

```json
{
  "descricao": "Garrafa térmica azul",
  "categoria": "665f1a2b3c4d5e6f7a8b9c02",
  "local": "665f1a2b3c4d5e6f7a8b9d01",
  "detalheLocal": "Em cima da mesa 4",
  "status": "encontrado"
}
```
**Resposta 201** — item criado (com categoria e local populados).
**Erros:**
`400` `{ "erro": "Descrição, categoria e local são obrigatórios." }` ·
`400` `{ "erro": "Para registrar devolução, utilize a rota específica de devolução." }` ·
`400` `{ "erro": "Data inválida." }` ·
`404` `{ "erro": "Categoria informada não existe." }` / `{ "erro": "Local informado não existe." }`

#### `PUT /api/itens/:id`
Atualização **parcial**: envie apenas o que mudou. Não aceita `status: "devolvido"`.
```json
{ "descricao": "Garrafa térmica azul (com adesivo)", "status": "perdido" }
```
**Resposta 200** — item atualizado.
**Erros:**
`409` `{ "erro": "Itens já devolvidos não podem ser editados." }` ·
`400` `{ "erro": "Não é permitido marcar como 'devolvido' via edição. Use o fluxo de devolução." }` ·
`400` `{ "erro": "A descrição do item não pode ficar vazia." }` ·
`404` `{ "erro": "Item não encontrado." }`

#### `PATCH /api/itens/:id/devolver`
Registra a devolução: muda o status para `devolvido`, grava `retiradoPor` e `dataDevolucao`.
**Corpo**
```json
{ "retiradoPor": "Maria da Silva" }
```
**Resposta 200**
```json
{
  "_id": "665f1a2b3c4d5e6f7a8b9e01",
  "descricao": "Garrafa térmica azul",
  "status": "devolvido",
  "retiradoPor": "Maria da Silva",
  "dataDevolucao": "2026-11-21T09:30:00.000Z"
}
```
*(campos como `categoria`, `local` e `data` também vêm na resposta real)*
**Erros:** `400` `{ "erro": "Informe o nome de quem retirou o item." }` · `404` · `409` `{ "erro": "Este item já foi devolvido anteriormente." }`

#### `DELETE /api/itens/:id`
**Resposta 204** — sem corpo. **Erros:** `400` · `404` `{ "erro": "Item não encontrado." }`

### 11.4 Rotas inexistentes

Qualquer caminho `/api/...` que não exista responde **404**:
```json
{ "erro": "Rota não encontrada." }
```

---

## 12. Códigos de status HTTP

| Código | Significado | Quando é usado neste projeto |
|:------:|-------------|------------------------------|
| **200** | OK | Consultas e atualizações bem-sucedidas |
| **201** | Created | Categoria, local ou item criados |
| **204** | No Content | Exclusões bem-sucedidas (sem corpo) |
| **400** | Bad Request | Campo obrigatório ausente, ID/data/status inválido, JSON malformado |
| **404** | Not Found | Registro inexistente, categoria/local inexistente em um item, rota inexistente |
| **409** | Conflict | Nome duplicado; item devolvido sendo editado/devolvido de novo; exclusão de categoria/local com itens |
| **500** | Internal Server Error | Falha inesperada (o detalhe é registrado no console do servidor, não vazado ao cliente) |

Todas as respostas de erro seguem o padrão `{ "erro": "mensagem" }` (e, em erros de validação do Mongoose, também `"detalhes"`).

---

## 13. Como o `server.js` funciona

O arquivo é totalmente comentado. Visão geral, de cima para baixo:

1. **Importações** — `dotenv/config` (carrega o `.env`), `express`, `cors`, `mongoose`, `path`/`url`, a função `conectarBanco` e os três *models*.
2. **Criação do app** — `const app = express()` e definição da porta (`process.env.PORT || 3000`). `__dirname` é recriado, pois não existe em módulos ES.
3. **Middlewares** (rodam em toda requisição, nesta ordem):
   - `cors()` — permite chamadas de outras origens;
   - `express.json()` — converte o corpo JSON em `req.body`;
   - *garantia de corpo* — define `req.body = {}` quando a requisição vem sem corpo (comportamento do Express 5);
   - `express.static(public)` — serve o front-end.
4. **Funções auxiliares**
   - `idValido(id)` — confere se é um ObjectId válido;
   - `textoValido(v)` — string não vazia (ignora espaços);
   - `STATUS_EDITAVEIS` / `STATUS_TODOS` — status permitidos;
   - `tratarErro(...)` — converte erros em respostas padronizadas: código `11000` → **409**, `ValidationError`/`CastError` → **400**, demais → **500**.
5. **Rotas de categorias** — CRUD + regra de exclusão (409 se houver itens).
6. **Rotas de locais** — CRUD + regra de exclusão (409 se houver itens).
7. **Rotas de itens** — `validarReferenciasItem` (confere categoria e local com `Promise.all`), listagem com filtros e `populate`, criação, edição com bloqueio de devolvidos, **PATCH de devolução** e exclusão.
8. **Tratamento de rotas inexistentes** — `app.use("/api", …)` devolve 404 em JSON.
9. **Middleware de erro global** — transforma JSON malformado em 400 e esconde falhas internas com um 500 genérico.
10. **Inicialização** — `conectarBanco().then(() => app.listen(...))`: o servidor só sobe **depois** de conectar ao banco.

Cada rota segue o mesmo padrão: **validar entrada → consultar/gravar no banco → responder com o status adequado**, tudo dentro de `try/catch` com `tratarErro`.

---

## 14. Interface web (front-end)

### Estrutura da página (`public/index.html`)

- **Cabeçalho** com identidade UNEX e o botão **“Gerenciar Categorias e Locais”**.
- **Cards de estatísticas** (total, encontrados, perdidos, devolvidos).
- **Coluna esquerda:** formulário *Registrar Item* (fica fixo ao rolar a página em telas grandes).
- **Coluna direita:** filtros e **mural de cards**.
- **Gaveta lateral** (`#gaveta`), **fundo escuro** (`#backdrop`) e **modal** (`#modal-overlay`) no fim do `<body>`.

### Camadas visuais (`z-index`)

| Camada | z-index |
|--------|:-------:|
| Fundo escuro da gaveta (`backdrop`) | 40 |
| Gaveta lateral | 50 |
| Modal centralizado | 60 |
| Aviso rápido (*toast*) | 70 |

### Comportamento da gaveta e do modal

| Ação do usuário | Resultado |
|-----------------|-----------|
| Clicar em **Gerenciar Categorias e Locais** | A gaveta desliza da direita (400 px no desktop, 100% no celular) |
| Alternar **Categorias / Locais** | Troca de aba sem rolagem longa; só a lista rola |
| **+ Nova… / Editar / Excluir** | Abre o modal por cima da gaveta, sem fechá-la |
| **Editar** | O campo já vem preenchido |
| **Excluir** | Modal pede confirmação; se a API responder 409 (itens vinculados), a mensagem aparece no próprio modal |
| **ESC** ou clique no fundo | Fecha o modal primeiro; se não houver modal, fecha a gaveta |
| Salvar / excluir com sucesso | Atualiza lista da gaveta, selects do formulário, filtro, mural e estatísticas |

### Mobile first

O CSS base é escrito para **telas pequenas** (uma coluna, gaveta em 100% de largura) e só depois é ampliado com `@media (min-width: …)`:

- `min-width: 640px` — estatísticas em 4 colunas, filtros lado a lado, mural em 2 colunas, gaveta com 400 px;
- `min-width: 960px` — layout em duas colunas (formulário 350 px + mural) e coluna do formulário fixa (*sticky*).

Também há suporte a `prefers-reduced-motion` (desliga animações) e altura `100dvh` na gaveta para navegadores móveis.

### Funções principais do `public/js/app.js`

| Função | O que faz |
|--------|-----------|
| `api(caminho, opções)` | Centraliza o `fetch`: monta o JSON, trata falha de rede e lança erro com a mensagem da API |
| `criar(tag, …)` | Cria elementos do DOM com segurança (texto via `textContent`) |
| `carregarCategoriasELocais()` | Busca as duas listas e atualiza selects, filtro e gaveta |
| `renderizarListaGaveta()` | Desenha a lista compacta com **Editar/Excluir** |
| `carregarItens()` / `criarCardItem()` | Buscam os itens (com filtros) e montam os cards |
| `atualizarEstatisticas()` | Calcula os totais do painel |
| `prepararEdicao()`, `devolverItem()`, `excluirItem()` | Ações sobre itens |
| `abrirGaveta()` / `fecharGaveta()` / `trocarAba()` | Controle da gaveta |
| `abrirModal()` / `fecharModal()` | Controle do modal (modos *criar*, *editar*, *excluir*) |
| `salvarModal()` / `confirmarExclusao()` | Enviam POST/PUT/DELETE e sincronizam a tela |
| `prenderFoco()` | Mantém o `Tab` dentro da gaveta/modal (acessibilidade) |

A interface usa **delegação de eventos**: um único ouvinte por área (mural e gaveta) lê `data-acao`, `data-tipo` e `data-id` dos botões, em vez de `onclick` espalhado.

---

## 15. Segurança

| Cuidado | Como foi tratado |
|---------|------------------|
| **XSS** | Nenhum dado da API é inserido com `innerHTML`. Os elementos são criados com `createElement`, `textContent` e `new Option()`, que tratam o conteúdo sempre como **texto**. Um item cadastrado como `<img src=x onerror=alert(1)>` aparece literalmente na tela e não executa. |
| **Credenciais** | Ficam no `.env`, ignorado pelo Git; o repositório traz só o `.env.example`. |
| **Arquivos do sistema** | `desktop.ini`, `Thumbs.db` e `.DS_Store` estão no `.gitignore`. |
| **Injeção de consulta (NoSQL)** | IDs são validados e convertidos para texto antes de consultar; filtros aceitam apenas valores esperados. |
| **Validação no servidor** | Todo corpo recebido é validado na API, independentemente do front-end. |
| **Vazamento de erros** | Falhas inesperadas viram `500` genérico; o detalhe fica só no log do servidor. |
| **CORS** | Habilitado de forma ampla por ser um projeto acadêmico; em produção real convém restringir a origem. |

> 🔐 Se a senha do banco já foi compartilhada ou enviada por engano (chat, print, commit), troque-a em **Atlas → Database Access** e atualize o `.env`.

---

## 16. Como testar a API

### Opção 1 — arquivo `requests.http` (recomendado)
1. Instale a extensão **REST Client** no VS Code.
2. Abra `requests.http` e clique em **Send Request** sobre cada requisição, de cima para baixo (as requisições “criar” guardam o `_id` para as seguintes).
3. O arquivo já traz os casos de erro: **400** (corpo vazio, ID malformado, status inválido), **404** (ID inexistente), **409** (nome duplicado, exclusão com vínculo, devolução repetida).

### Opção 2 — `curl`
```bash
# Criar categoria
curl -X POST http://localhost:3000/api/categorias \
  -H "Content-Type: application/json" \
  -d '{"nome":"Eletrônicos"}'

# Listar itens filtrando
curl "http://localhost:3000/api/itens?status=encontrado"

# Provocar um erro 400
curl -X POST http://localhost:3000/api/categorias \
  -H "Content-Type: application/json" \
  -d '{"nome":""}'
```

### Opção 3 — Postman, Insomnia ou Thunder Client
Importe as rotas da [tabela de endpoints](#11-documentação-da-api-endpoints) usando `http://localhost:3000/api` como base.

---

## 17. Roteiro de demonstração (apresentação)

Sugestão de fluxo para os 10–15 minutos:

1. **Apresentar o projeto** (1 min): objetivo e tecnologias.
2. **Fluxo completo pela interface** (4 min)
   - Abrir **Gerenciar Categorias e Locais** → criar uma categoria e um local pelo modal.
   - Cadastrar um item no formulário.
   - Abrir o **painel do MongoDB Atlas** e mostrar o documento gravado.
   - **Editar** o item e **excluí-lo**, mostrando a mudança no Atlas.
   - Devolver um item e mostrar `retiradoPor` / `dataDevolucao`.
3. **Persistência** (1 min): reiniciar o servidor e mostrar que os dados continuam.
4. **API em ferramenta de testes** (3 min): rodar `requests.http` e mostrar pelo menos um erro tratado:
   - **409** ao excluir categoria com itens vinculados;
   - **409** ao devolver/editar item já devolvido;
   - **400/404** com dados ou ID inválidos.
5. **Código** (2 min): mostrar o `server.js` comentado e a estrutura de pastas.
6. **Diferencial** (1 min): link público da API publicada, se houver.

> Cada integrante deve saber explicar qualquer parte do código — vale ensaiar trocando quem explica cada etapa.

---

## 18. Publicação (deploy) — diferencial

Exemplo com o [Render](https://render.com) (plano gratuito):

1. Envie o projeto para o GitHub (sem `.env` e sem `node_modules`).
2. No Render: **New → Web Service** e conecte o repositório.
3. Configure:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. Em **Environment**, cadastre `MONGODB_URI` com a mesma string do `.env`.
5. No Atlas, mantenha o **Network Access** liberado (`0.0.0.0/0`).
6. Aguarde o deploy e acesse o link público gerado (o front-end e a API ficam no mesmo endereço, pois o Express serve a pasta `public/`).

> No plano gratuito o serviço “dorme” após inatividade; a primeira requisição pode demorar alguns segundos.

---

## 19. Solução de problemas

| Sintoma | Causa provável | Solução |
|---------|----------------|---------|
| `Erro ao conectar ao MongoDB: bad auth` | Usuário ou senha incorretos | Confira o usuário em *Database Access* e a senha no `.env` (codifique caracteres especiais) |
| `Erro ao conectar … ENOTFOUND` / `timeout` | IP não liberado ou string errada | Libere o IP em *Network Access* e confira o cluster na URI |
| `The uri parameter … must be a string` | `.env` ausente ou `MONGODB_URI` vazia | Crie o `.env` a partir do `.env.example` |
| `Cannot find module …` | Dependências não instaladas | Rode `npm install` |
| `ERR_MODULE_NOT_FOUND` em `src/...` | Arquivos fora das pastas esperadas | Confira a [estrutura de pastas](#4-estrutura-de-pastas) |
| `EADDRINUSE` | Porta 3000 em uso | Feche o outro processo ou mude `PORT` no `.env` |
| Página abre sem estilo/JS | Arquivos fora de `public/css` e `public/js` | Confira os caminhos de `css/style.css` e `js/app.js` |
| Selects aparecem pedindo “Cadastre…” | Ainda não há categorias/locais | Use **Gerenciar Categorias e Locais** |
| `409` ao excluir categoria/local | Existem itens vinculados | Exclua ou edite os itens antes (comportamento esperado) |

---

## 20. Checklist dos requisitos da atividade

| Requisito do professor | Atendido | Onde |
|------------------------|:--------:|------|
| Servidor Node.js com Express | ✅ | `server.js` |
| Arquitetura REST e verbos GET, POST, PUT/PATCH, DELETE | ✅ | [Seção 11](#11-documentação-da-api-endpoints) |
| Mínimo de 2 recursos relacionados, com CRUD completo | ✅ | Categorias, Locais e Itens (Item referencia os outros dois) |
| Rota com parâmetro de rota (`/api/recurso/:id`) | ✅ | `/api/itens/:id`, `/api/categorias/:id`, `/api/locais/:id` |
| Rota com filtro por query string | ✅ | `/api/itens?status=encontrado&categoria=id` |
| Validação do body e status 200, 201, 204, 400, 404, 409, 500 | ✅ | [Seções 10 e 12](#10-regras-de-negócio-e-validações) |
| `PATCH /api/itens/:id/devolver` (quem retirou + data) | ✅ | `server.js` |
| Regra: item devolvido não pode ser editado nem devolvido de novo (409) | ✅ | `PUT` e `PATCH` de itens |
| Regra: categoria com itens não pode ser excluída (409) | ✅ | `DELETE /api/categorias/:id` |
| Banco de dados real em produção (nuvem) | ✅ | MongoDB Atlas |
| Dados persistem após reiniciar o servidor | ✅ | [Seção 8](#8-banco-de-dados-mongodb-atlas) |
| Interface com `fetch` e DOM (exibir, cadastrar, editar, excluir) | ✅ | `public/js/app.js` |
| Mural em cards, filtros por categoria e status, formulário | ✅ | `public/index.html` |
| Mobile first (`@media (min-width)`) | ✅ | `public/css/style.css` |
| Uso seguro do DOM (sem `innerHTML` com dados) | ✅ | [Seção 15](#15-segurança) |
| Comentários no `server.js` e nas rotas | ✅ | `server.js` |
| Credenciais em `.env` + `.gitignore` + `.env.example` | ✅ | [Seção 7](#7-variáveis-de-ambiente) |
| Sem arquivos do sistema no repositório (`desktop.ini`) | ✅ | `.gitignore` |
| `README.md` com instalação, descrição e tabela de endpoints | ✅ | Este arquivo |
| Código no GitHub | ⬜ | Enviar o link ao professor até 30/11/2026 |
| Teste das rotas em ferramenta (Postman/Insomnia/.http) | ✅ | `requests.http` |
| Diferencial: publicação em hospedagem | ⬜ opcional | [Seção 18](#18-publicação-deploy--diferencial) |

---

## 👥 Autores

Projeto desenvolvido pelo trio na disciplina **Desenvolvimento de API's** — UNEX, 2026.2.

_Substitua a tabela de integrantes no início deste arquivo pelos nomes reais do grupo._
