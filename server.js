// =====================================================================
// server.js — API do "Achados & Perdidos do Campus"
// Stack: Node.js + Express + MongoDB Atlas (via Mongoose)
// =====================================================================

// Carrega as variáveis do arquivo .env (PORT, MONGODB_URI) para process.env.
// Assim as credenciais do banco NUNCA ficam escritas no código.
import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Função que abre a conexão com o MongoDB Atlas.
import { conectarBanco } from "./src/config/db.js";
// Models (esquemas das coleções do banco).
import Categoria from "./src/models/Categoria.js";
import Local from "./src/models/Local.js";
import Item from "./src/models/Item.js";

const app = express();
const PORT = process.env.PORT || 3000;

// Em módulos ES (import/export) não existe __dirname; esta linha o recria.
// Assim a pasta public/ é encontrada mesmo se o servidor for iniciado
// de outro diretório.
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------
// MIDDLEWARES (rodam antes das rotas, em toda requisição)
// ---------------------------------------------------------------------
app.use(cors()); // permite que outros domínios chamem a API
app.use(express.json()); // converte o corpo (body) JSON em req.body
// No Express 5, se a requisição chegar SEM corpo, req.body fica "undefined" e
// qualquer "const { campo } = req.body" lançaria erro 500. Este middleware
// garante um objeto vazio, para a validação responder 400 corretamente.
app.use((req, res, next) => {
  req.body = req.body ?? {};
  next();
});
app.use(express.static(path.join(__dirname, "public"))); // serve o front-end (pasta public/)

// ---------------------------------------------------------------------
// FUNÇÕES AUXILIARES
// ---------------------------------------------------------------------

// Verifica se um texto tem formato de ObjectId do MongoDB.
// Evita erro do Mongoose ao buscar por IDs malformados.
const idValido = (id) => mongoose.Types.ObjectId.isValid(id);

// Verifica se o valor é uma string com conteúdo (não vazia, não só espaços).
// Também protege contra enviarem número/objeto onde se espera texto.
const textoValido = (v) => typeof v === "string" && v.trim().length > 0;

// Status que podem ser definidos manualmente por cadastro/edição.
// "devolvido" só é alcançado pela rota PATCH /devolver.
const STATUS_EDITAVEIS = ["perdido", "encontrado"];
const STATUS_TODOS = [...STATUS_EDITAVEIS, "devolvido"];

// Trata erros inesperados de forma padronizada:
//  - 11000       -> chave duplicada (nome único)      => 409 Conflict
//  - Validation  -> dados inválidos segundo o schema  => 400 Bad Request
//  - qualquer outro                                   => 500 Internal Error
function tratarErro(res, erro, mensagemPadrao, mensagemDuplicado) {
  if (erro.code === 11000) {
    return res.status(409).json({ erro: mensagemDuplicado || "Registro duplicado." });
  }
  if (erro.name === "ValidationError" || erro.name === "CastError") {
    return res.status(400).json({ erro: "Dados inválidos.", detalhes: erro.message });
  }
  console.error(mensagemPadrao, erro);
  return res.status(500).json({ erro: mensagemPadrao });
}

// =====================================================================
// ROTAS DE CATEGORIAS  (/api/categorias)
// =====================================================================

// GET /api/categorias -> lista todas, em ordem alfabética.
app.get("/api/categorias", async (req, res) => {
  try {
    const categorias = await Categoria.find().sort({ nome: 1 });
    res.status(200).json(categorias);
  } catch (erro) {
    tratarErro(res, erro, "Erro ao listar categorias.");
  }
});

// GET /api/categorias/:id -> busca uma categoria pelo ID (parâmetro de rota).
app.get("/api/categorias/:id", async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ erro: "ID inválido." });
    const categoria = await Categoria.findById(req.params.id);
    if (!categoria) return res.status(404).json({ erro: "Categoria não encontrada." });
    res.status(200).json(categoria);
  } catch (erro) {
    tratarErro(res, erro, "Erro ao buscar categoria.");
  }
});

// POST /api/categorias -> cria uma categoria. Body: { "nome": "Eletrônicos" }
app.post("/api/categorias", async (req, res) => {
  try {
    const { nome } = req.body;
    if (!textoValido(nome)) {
      return res.status(400).json({ erro: "O nome da categoria é obrigatório." });
    }
    const nova = await Categoria.create({ nome: nome.trim() });
    res.status(201).json(nova);
  } catch (erro) {
    tratarErro(res, erro, "Erro ao criar categoria.", "Já existe uma categoria com esse nome.");
  }
});

// PUT /api/categorias/:id -> atualiza o nome da categoria.
app.put("/api/categorias/:id", async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ erro: "ID inválido." });
    const { nome } = req.body;
    if (!textoValido(nome)) {
      return res.status(400).json({ erro: "O nome da categoria é obrigatório." });
    }
    // new: true devolve o documento já atualizado; runValidators aplica o schema.
    const atualizada = await Categoria.findByIdAndUpdate(
      req.params.id,
      { nome: nome.trim() },
      { new: true, runValidators: true }
    );
    if (!atualizada) return res.status(404).json({ erro: "Categoria não encontrada." });
    res.status(200).json(atualizada);
  } catch (erro) {
    tratarErro(res, erro, "Erro ao atualizar categoria.", "Já existe uma categoria com esse nome.");
  }
});

// DELETE /api/categorias/:id -> remove a categoria.
// REGRA DE NEGÓCIO: não pode excluir se houver itens vinculados (409).
app.delete("/api/categorias/:id", async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ erro: "ID inválido." });

    const itemVinculado = await Item.exists({ categoria: req.params.id });
    if (itemVinculado) {
      return res.status(409).json({
        erro: "Não é possível excluir esta categoria pois existem itens vinculados a ela."
      });
    }

    const excluida = await Categoria.findByIdAndDelete(req.params.id);
    if (!excluida) return res.status(404).json({ erro: "Categoria não encontrada." });
    res.status(204).send(); // 204 = sucesso, sem corpo na resposta
  } catch (erro) {
    tratarErro(res, erro, "Erro ao excluir categoria.");
  }
});

// =====================================================================
// ROTAS DE LOCAIS  (/api/locais)
// =====================================================================

// GET /api/locais -> lista todos, em ordem alfabética.
app.get("/api/locais", async (req, res) => {
  try {
    const locais = await Local.find().sort({ nome: 1 });
    res.status(200).json(locais);
  } catch (erro) {
    tratarErro(res, erro, "Erro ao listar locais.");
  }
});

// GET /api/locais/:id -> busca um local pelo ID.
app.get("/api/locais/:id", async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ erro: "ID inválido." });
    const local = await Local.findById(req.params.id);
    if (!local) return res.status(404).json({ erro: "Local não encontrado." });
    res.status(200).json(local);
  } catch (erro) {
    tratarErro(res, erro, "Erro ao buscar local.");
  }
});

// POST /api/locais -> cria um local. Body: { "nome": "Cantina", "referencia": "térreo" }
app.post("/api/locais", async (req, res) => {
  try {
    const { nome, referencia } = req.body;
    if (!textoValido(nome)) {
      return res.status(400).json({ erro: "O nome do local é obrigatório." });
    }
    if (referencia !== undefined && typeof referencia !== "string") {
      return res.status(400).json({ erro: "A referência deve ser um texto." });
    }
    const novo = await Local.create({
      nome: nome.trim(),
      referencia: referencia?.trim() || ""
    });
    res.status(201).json(novo);
  } catch (erro) {
    tratarErro(res, erro, "Erro ao criar local.", "Já existe um local com esse nome.");
  }
});

// PUT /api/locais/:id -> atualiza nome e referência do local.
app.put("/api/locais/:id", async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ erro: "ID inválido." });
    const { nome, referencia } = req.body;
    if (!textoValido(nome)) {
      return res.status(400).json({ erro: "O nome do local é obrigatório." });
    }
    if (referencia !== undefined && typeof referencia !== "string") {
      return res.status(400).json({ erro: "A referência deve ser um texto." });
    }
    const atualizado = await Local.findByIdAndUpdate(
      req.params.id,
      { nome: nome.trim(), referencia: referencia?.trim() || "" },
      { new: true, runValidators: true }
    );
    if (!atualizado) return res.status(404).json({ erro: "Local não encontrado." });
    res.status(200).json(atualizado);
  } catch (erro) {
    tratarErro(res, erro, "Erro ao atualizar local.", "Já existe um local com esse nome.");
  }
});

// DELETE /api/locais/:id -> remove o local (409 se houver itens vinculados).
app.delete("/api/locais/:id", async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ erro: "ID inválido." });

    const itemVinculado = await Item.exists({ local: req.params.id });
    if (itemVinculado) {
      return res.status(409).json({
        erro: "Não é possível excluir este local pois existem itens vinculados a ele."
      });
    }

    const excluido = await Local.findByIdAndDelete(req.params.id);
    if (!excluido) return res.status(404).json({ erro: "Local não encontrado." });
    res.status(204).send();
  } catch (erro) {
    tratarErro(res, erro, "Erro ao excluir local.");
  }
});

// =====================================================================
// ROTAS DE ITENS  (/api/itens)
// =====================================================================

// Confere se a categoria e o local informados realmente existem no banco.
// Retorna { valido: true } ou { valido: false, status, erro }.
async function validarReferenciasItem(categoriaId, localId) {
  // String(...) transforma ObjectId em texto e rejeita objetos/arrays enviados
  // no lugar de IDs (ex.: { "$ne": null }), evitando consultas maliciosas.
  categoriaId = String(categoriaId);
  localId = String(localId);
  if (!idValido(categoriaId) || !idValido(localId)) {
    return { valido: false, status: 400, erro: "ID de categoria ou local inválido." };
  }
  // Promise.all executa as duas consultas ao mesmo tempo (mais rápido).
  const [catExiste, locExiste] = await Promise.all([
    Categoria.exists({ _id: categoriaId }),
    Local.exists({ _id: localId })
  ]);
  if (!catExiste) return { valido: false, status: 404, erro: "Categoria informada não existe." };
  if (!locExiste) return { valido: false, status: 404, erro: "Local informado não existe." };
  return { valido: true };
}

// GET /api/itens -> lista itens, com FILTROS por query string:
//   /api/itens?status=encontrado&categoria=<idCategoria>
app.get("/api/itens", async (req, res) => {
  try {
    const filtro = {};

    if (req.query.status) {
      if (!STATUS_TODOS.includes(req.query.status)) { // (array ou texto fora da lista -> 400)
        return res.status(400).json({
          erro: `Status inválido. Use: ${STATUS_TODOS.join(", ")}.`
        });
      }
      filtro.status = req.query.status;
    }

    if (req.query.categoria) {
      // typeof evita ?categoria=a&categoria=b (que chegaria como array).
      if (typeof req.query.categoria !== "string" || !idValido(req.query.categoria)) {
        return res.status(400).json({ erro: "ID de categoria inválido no filtro." });
      }
      filtro.categoria = req.query.categoria;
    }

    // populate troca os IDs de categoria/local pelos documentos completos.
    const itens = await Item.find(filtro)
      .populate("categoria", "nome")
      .populate("local", "nome referencia")
      .sort({ createdAt: -1 }); // mais recentes primeiro

    res.status(200).json(itens);
  } catch (erro) {
    tratarErro(res, erro, "Erro ao listar itens.");
  }
});

// GET /api/itens/:id -> busca um item pelo ID.
app.get("/api/itens/:id", async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ erro: "ID inválido." });
    const item = await Item.findById(req.params.id)
      .populate("categoria", "nome")
      .populate("local", "nome referencia");
    if (!item) return res.status(404).json({ erro: "Item não encontrado." });
    res.status(200).json(item);
  } catch (erro) {
    tratarErro(res, erro, "Erro ao buscar item.");
  }
});

// POST /api/itens -> cadastra um item.
// Body: { descricao, categoria(id), local(id), detalheLocal?, data?, status? }
app.post("/api/itens", async (req, res) => {
  try {
    const { descricao, categoria, local, detalheLocal, data, status } = req.body;

    // Campos obrigatórios.
    if (!textoValido(descricao) || !categoria || !local) {
      return res.status(400).json({ erro: "Descrição, categoria e local são obrigatórios." });
    }
    if (detalheLocal !== undefined && typeof detalheLocal !== "string") {
      return res.status(400).json({ erro: "O detalhe do local deve ser um texto." });
    }

    // Um item novo só pode nascer como "perdido" ou "encontrado".
    if (status !== undefined && !STATUS_EDITAVEIS.includes(status)) {
      return res.status(400).json({
        erro: status === "devolvido"
          ? "Para registrar devolução, utilize a rota específica de devolução."
          : "Status inválido. Use: perdido ou encontrado."
      });
    }

    // Data opcional: se vier, precisa ser uma data válida.
    if (data !== undefined && isNaN(new Date(data).getTime())) {
      return res.status(400).json({ erro: "Data inválida." });
    }

    // Categoria e local precisam existir.
    const ref = await validarReferenciasItem(categoria, local);
    if (!ref.valido) return res.status(ref.status).json({ erro: ref.erro });

    const novoItem = await Item.create({
      descricao: descricao.trim(),
      categoria,
      local,
      detalheLocal: detalheLocal?.trim() || "",
      data: data ? new Date(data) : Date.now(),
      status: status || "encontrado"
    });

    const populado = await novoItem.populate(["categoria", "local"]);
    res.status(201).json(populado);
  } catch (erro) {
    tratarErro(res, erro, "Erro ao cadastrar item.");
  }
});

// PUT /api/itens/:id -> edita um item.
// REGRA DE NEGÓCIO: item já devolvido NÃO pode ser editado (409).
app.put("/api/itens/:id", async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ erro: "ID inválido." });

    const existente = await Item.findById(req.params.id);
    if (!existente) return res.status(404).json({ erro: "Item não encontrado." });

    if (existente.status === "devolvido") {
      return res.status(409).json({ erro: "Itens já devolvidos não podem ser editados." });
    }

    const { descricao, categoria, local, detalheLocal, status } = req.body;

    // Só aceita perdido/encontrado; devolução tem rota própria.
    if (status !== undefined && !STATUS_EDITAVEIS.includes(status)) {
      return res.status(400).json({
        erro: status === "devolvido"
          ? "Não é permitido marcar como 'devolvido' via edição. Use o fluxo de devolução."
          : "Status inválido. Use: perdido ou encontrado."
      });
    }
    if (descricao !== undefined && !textoValido(descricao)) {
      return res.status(400).json({ erro: "A descrição do item não pode ficar vazia." });
    }
    if (detalheLocal !== undefined && typeof detalheLocal !== "string") {
      return res.status(400).json({ erro: "O detalhe do local deve ser um texto." });
    }

    // Campos não enviados mantêm o valor atual (atualização parcial).
    const proximaCategoria = categoria ?? existente.categoria;
    const proximoLocal = local ?? existente.local;

    const ref = await validarReferenciasItem(proximaCategoria, proximoLocal);
    if (!ref.valido) return res.status(ref.status).json({ erro: ref.erro });

    const atualizado = await Item.findByIdAndUpdate(
      req.params.id,
      {
        descricao: descricao !== undefined ? descricao.trim() : existente.descricao,
        categoria: proximaCategoria,
        local: proximoLocal,
        detalheLocal: detalheLocal !== undefined ? detalheLocal.trim() : existente.detalheLocal,
        status: status ?? existente.status
      },
      { new: true, runValidators: true }
    ).populate(["categoria", "local"]);

    res.status(200).json(atualizado);
  } catch (erro) {
    tratarErro(res, erro, "Erro ao atualizar item.");
  }
});

// PATCH /api/itens/:id/devolver -> registra a devolução ao dono.
// Body: { "retiradoPor": "Maria" }. Grava quem retirou e a data/hora atual.
// REGRA DE NEGÓCIO: item já devolvido não pode ser devolvido de novo (409).
app.patch("/api/itens/:id/devolver", async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ erro: "ID inválido." });

    const { retiradoPor } = req.body;
    if (!textoValido(retiradoPor)) {
      return res.status(400).json({ erro: "Informe o nome de quem retirou o item." });
    }

    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ erro: "Item não encontrado." });

    if (item.status === "devolvido") {
      return res.status(409).json({ erro: "Este item já foi devolvido anteriormente." });
    }

    item.status = "devolvido";
    item.retiradoPor = retiradoPor.trim();
    item.dataDevolucao = new Date();
    await item.save();

    const populado = await item.populate(["categoria", "local"]);
    res.status(200).json(populado);
  } catch (erro) {
    tratarErro(res, erro, "Erro ao registrar devolução.");
  }
});

// DELETE /api/itens/:id -> remove o item do mural.
app.delete("/api/itens/:id", async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ erro: "ID inválido." });
    const excluido = await Item.findByIdAndDelete(req.params.id);
    if (!excluido) return res.status(404).json({ erro: "Item não encontrado." });
    res.status(204).send();
  } catch (erro) {
    tratarErro(res, erro, "Erro ao excluir item.");
  }
});

// Rota para qualquer caminho /api/... que não exista -> 404 em JSON.
app.use("/api", (req, res) => {
  res.status(404).json({ erro: "Rota não encontrada." });
});

// Erro de JSON malformado no body (ex.: vírgula sobrando) -> 400 em vez de 500.
app.use((erro, req, res, next) => {
  if (erro.type === "entity.parse.failed") {
    return res.status(400).json({ erro: "JSON inválido no corpo da requisição." });
  }
  console.error(erro);
  res.status(500).json({ erro: "Erro interno do servidor." });
});

// ---------------------------------------------------------------------
// INICIALIZAÇÃO: primeiro conecta ao MongoDB; só depois sobe o servidor.
// Se a conexão falhar, conectarBanco() encerra o processo.
// ---------------------------------------------------------------------
conectarBanco().then(() => {
  app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
  });
});
