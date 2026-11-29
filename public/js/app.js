// =====================================================================
// app.js — front-end do Achados & Perdidos (fetch + DOM)
//
// Fluxo geral:
//   1. A página carrega categorias, locais, itens e estatísticas da API.
//   2. O formulário da esquerda cadastra/edita itens (POST / PUT).
//   3. O botão "Gerenciar Categorias e Locais" abre a GAVETA LATERAL,
//      onde ficam as listas (abas). Criar/Editar/Excluir abrem um MODAL
//      centralizado por cima da gaveta.
//   4. Tudo que muda no banco atualiza na hora: lista da gaveta, selects
//      do formulário, filtro do mural, cards e estatísticas.
//
// SEGURANÇA (XSS): nenhum dado vindo da API é inserido via innerHTML.
// Os elementos são criados com document.createElement e o texto entra
// por textContent / Option, que tratam tudo como TEXTO, nunca como HTML.
// =====================================================================
const API = "/api";

// ---------- Referências aos elementos da página ----------
// Formulário principal (item)
const formItem = document.getElementById("form-item");
const inputId = document.getElementById("item-id");
const inputDescricao = document.getElementById("descricao");
const selectCategoria = document.getElementById("categoria");
const selectLocal = document.getElementById("local");
const inputDetalheLocal = document.getElementById("detalhe-local");
const selectStatus = document.getElementById("status");
const formTitulo = document.getElementById("form-titulo");
const btnCancelar = document.getElementById("btn-cancelar-edicao");

// Mural, filtros, estatísticas e avisos
const filtroStatus = document.getElementById("filtro-status");
const filtroCategoria = document.getElementById("filtro-categoria");
const mural = document.getElementById("mural-itens");
const banner = document.getElementById("feedback-banner");
const toast = document.getElementById("toast");

const statTotal = document.getElementById("stat-total");
const statEncontrados = document.getElementById("stat-encontrados");
const statPerdidos = document.getElementById("stat-perdidos");
const statDevolvidos = document.getElementById("stat-devolvidos");

// Gaveta lateral
const btnAbrirGaveta = document.getElementById("btn-abrir-gaveta");
const btnFecharGaveta = document.getElementById("btn-fechar-gaveta");
const backdrop = document.getElementById("backdrop");
const gaveta = document.getElementById("gaveta");
const abas = document.querySelectorAll(".aba");
const paineis = {
  categorias: document.getElementById("painel-categorias"),
  locais: document.getElementById("painel-locais")
};
const listaCategorias = document.getElementById("lista-categorias");
const listaLocais = document.getElementById("lista-locais");

// Modal
const modalOverlay = document.getElementById("modal-overlay");
const modalTitulo = document.getElementById("modal-titulo");
const formModal = document.getElementById("form-modal");
const modalLabelNome = document.getElementById("modal-label-nome");
const modalNome = document.getElementById("modal-nome");
const campoModalRef = document.getElementById("campo-modal-ref");
const modalRef = document.getElementById("modal-ref");
const blocoConfirmar = document.getElementById("modal-confirmar");
const modalMensagem = document.getElementById("modal-mensagem");
const modalErro = document.getElementById("modal-erro");
const btnModalSalvar = document.getElementById("btn-modal-salvar");
const btnModalExcluir = document.getElementById("btn-modal-excluir");

// ---------- Estado em memória ----------
const estado = {
  categorias: [], // última lista recebida da API
  locais: []
};
// Qual registro o modal está manipulando: tipo = "categoria" | "local",
// modo = "criar" | "editar" | "excluir".
let modalEstado = { tipo: null, modo: null, id: null };
let focoAntesDaGaveta = null;
let focoAntesDoModal = null;
let timeoutAviso = null;

// ---------- Utilitários ----------

// Cria um elemento de forma segura. "texto" entra via textContent.
function criar(tag, { classe, texto, attrs, dataset } = {}, filhos = []) {
  const no = document.createElement(tag);
  if (classe) no.className = classe;
  if (texto !== undefined) no.textContent = texto;
  for (const [chave, valor] of Object.entries(attrs || {})) no.setAttribute(chave, valor);
  for (const [chave, valor] of Object.entries(dataset || {})) no.dataset[chave] = valor;
  for (const filho of filhos) if (filho) no.append(filho); // string vira nó de texto
  return no;
}

// Botão pequeno de ação (usa data-* para a delegação de eventos).
function criarBotao(texto, classe, dataset) {
  return criar("button", { classe, texto, attrs: { type: "button" }, dataset });
}

// Faz a chamada à API com fetch. Em caso de erro (status fora de 2xx ou
// falha de rede) lança um Error com a mensagem amigável enviada pela API.
async function api(caminho, { metodo = "GET", corpo } = {}) {
  const opcoes = { method: metodo, headers: {} };
  if (corpo !== undefined) {
    opcoes.headers["Content-Type"] = "application/json";
    opcoes.body = JSON.stringify(corpo);
  }

  let res;
  try {
    res = await fetch(`${API}${caminho}`, opcoes);
  } catch {
    throw new Error("Não foi possível conectar ao servidor.");
  }

  if (!res.ok) {
    const resposta = await res.json().catch(() => ({}));
    throw new Error(resposta.erro || `Erro ${res.status} ao comunicar com a API.`);
  }
  return res.status === 204 ? null : res.json(); // 204 = sem corpo
}

const gavetaAberta = () => gaveta.classList.contains("aberta");
const modalAberto = () => !modalOverlay.classList.contains("oculto");

// Mostra mensagem de sucesso/erro por 4 segundos. Com a gaveta aberta o
// aviso aparece como "toast" (por cima dela); senão, na faixa do topo.
function mostrarFeedback(mensagem, tipo = "sucesso") {
  clearTimeout(timeoutAviso);
  banner.className = "banner oculto";
  toast.className = "banner toast oculto";

  const alvo = gavetaAberta() || modalAberto() ? toast : banner;
  alvo.textContent = mensagem;
  alvo.className = alvo === toast ? `banner toast ${tipo}` : `banner ${tipo}`;

  timeoutAviso = setTimeout(() => {
    banner.className = "banner oculto";
    toast.className = "banner toast oculto";
  }, 4000);
}

// Preenche um <select> com <option> criadas via new Option (seguro contra XSS).
function preencherSelect(select, lista, selecionado, textoPlaceholder, textoVazio) {
  select.replaceChildren();
  const placeholder = new Option(lista.length ? textoPlaceholder : textoVazio, "", true, true);
  placeholder.disabled = true;
  select.append(placeholder);

  let achou = false;
  for (const registro of lista) {
    const marcada = registro._id === selecionado;
    if (marcada) achou = true;
    select.append(new Option(registro.nome, registro._id, false, marcada));
  }
  if (!achou) placeholder.selected = true;
}

// ---------- Categorias e Locais: carregamento e renderização ----------

// Busca categorias e locais na API e atualiza TUDO que depende deles:
// selects do formulário, filtro do mural e as listas da gaveta.
// Se os parâmetros não forem informados, preserva a seleção atual.
async function carregarCategoriasELocais(
  categoriaSelecionada = selectCategoria.value,
  localSelecionado = selectLocal.value
) {
  const [categorias, locais] = await Promise.all([api("/categorias"), api("/locais")]);
  estado.categorias = categorias;
  estado.locais = locais;

  preencherSelect(selectCategoria, categorias, categoriaSelecionada,
    "Selecione uma categoria", "Cadastre uma categoria em “Gerenciar”");
  preencherSelect(selectLocal, locais, localSelecionado,
    "Selecione um local", "Cadastre um local em “Gerenciar”");

  // Filtro do mural: mantém a opção "Todas" e preserva a escolha atual.
  const filtroAtual = filtroCategoria.value;
  filtroCategoria.replaceChildren(new Option("Todas as categorias", ""));
  for (const c of categorias) {
    filtroCategoria.append(new Option(c.nome, c._id, false, c._id === filtroAtual));
  }

  renderizarListaGaveta(listaCategorias, categorias, "categoria");
  renderizarListaGaveta(listaLocais, locais, "local");
}

// Desenha a lista compacta de uma aba (nome + botões Editar/Excluir).
function renderizarListaGaveta(ul, registros, tipo) {
  if (registros.length === 0) {
    const vazio = tipo === "categoria" ? "Nenhuma categoria cadastrada." : "Nenhum local cadastrado.";
    ul.replaceChildren(criar("li", {}, [criar("small", { texto: vazio })]));
    return;
  }

  const itens = registros.map((registro) => {
    const nome = criar("span", { classe: "nome-aux", texto: registro.nome });
    if (tipo === "local" && registro.referencia) {
      nome.append(document.createElement("br"), criar("small", { texto: registro.referencia }));
    }
    const acoes = criar("span", { classe: "acoes-aux" }, [
      criarBotao("Editar", "btn btn-neutro btn-mini", { acao: "editar", tipo, id: registro._id }),
      criarBotao("Excluir", "btn btn-perigo btn-mini", { acao: "excluir", tipo, id: registro._id })
    ]);
    return criar("li", {}, [nome, acoes]);
  });
  ul.replaceChildren(...itens);
}

// Atualiza mural + estatísticas (usado após qualquer mudança nos dados).
async function atualizarMuralEEstatisticas() {
  await Promise.all([carregarItens(), atualizarEstatisticas()]);
}

// ---------- Estatísticas e mural ----------

async function atualizarEstatisticas() {
  try {
    const todos = await api("/itens");
    statTotal.textContent = todos.length;
    statEncontrados.textContent = todos.filter((i) => i.status === "encontrado").length;
    statPerdidos.textContent = todos.filter((i) => i.status === "perdido").length;
    statDevolvidos.textContent = todos.filter((i) => i.status === "devolvido").length;
  } catch {
    /* estatísticas são secundárias: se falharem, o mural continua funcionando */
  }
}

// Linha "Rótulo: valor" dos cards.
function linhaMeta(rotulo, valor) {
  return criar("p", {}, [criar("strong", { texto: rotulo }), ` ${valor}`]);
}

// Monta o card de um item do mural.
function criarCardItem(item) {
  const devolvido = item.status === "devolvido";
  const dataFmt = new Date(item.data).toLocaleDateString("pt-BR");
  const referencia = item.local?.referencia ? ` (${item.local.referencia})` : "";
  const dados = { id: item._id };

  const meta = criar("div", { classe: "item-meta" }, [
    linhaMeta("Categoria:", item.categoria?.nome || "Não informada"),
    linhaMeta("Local:", `${item.local?.nome || "Não informado"}${referencia}`),
    item.detalheLocal ? linhaMeta("Detalhes do local:", item.detalheLocal) : null
  ]);

  const conteudo = criar("div", {}, [
    criar("div", { classe: "item-topo" }, [
      criar("span", { classe: `badge ${item.status}`, texto: item.status }),
      criar("span", { classe: "item-data", texto: dataFmt })
    ]),
    criar("h3", { texto: item.descricao }),
    meta,
    devolvido ? criar("div", { classe: "devolucao-box", texto: `Retirado por: ${item.retiradoPor}` }) : null
  ]);

  const acoes = criar("div", { classe: "acoes-card" }, [
    !devolvido ? criarBotao("Devolver", "btn btn-sucesso", { acao: "devolver", ...dados }) : null,
    !devolvido ? criarBotao("Editar", "btn btn-neutro", { acao: "editar", ...dados }) : null,
    criarBotao("Excluir", "btn btn-perigo", { acao: "excluir", ...dados })
  ]);

  return criar("article", { classe: `card item-card status-${item.status}` }, [conteudo, acoes]);
}

// Busca os itens (aplicando os filtros via query string) e desenha os cards.
async function carregarItens() {
  const params = new URLSearchParams();
  if (filtroStatus.value) params.append("status", filtroStatus.value);
  if (filtroCategoria.value) params.append("categoria", filtroCategoria.value);

  let itens;
  try {
    itens = await api(`/itens?${params.toString()}`);
  } catch {
    mural.replaceChildren(criar("div", { classe: "card vazio-card", texto: "Não foi possível carregar os itens." }));
    return;
  }

  if (itens.length === 0) {
    mural.replaceChildren(
      criar("div", { classe: "card vazio-card", texto: "Nenhum item encontrado para os filtros selecionados." })
    );
    return;
  }
  mural.replaceChildren(...itens.map(criarCardItem));
}

// ---------- Ações sobre itens ----------

async function prepararEdicao(id) {
  try {
    const item = await api(`/itens/${id}`);
    inputId.value = item._id;
    inputDescricao.value = item.descricao;
    inputDetalheLocal.value = item.detalheLocal || "";
    await carregarCategoriasELocais(item.categoria?._id || "", item.local?._id || "");
    selectStatus.value = item.status;

    formTitulo.textContent = "Editar Item";
    btnCancelar.classList.remove("oculto");
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (erro) {
    mostrarFeedback(erro.message, "erro");
  }
}

async function devolverItem(id) {
  const retiradoPor = prompt("Informe o nome completo de quem está retirando o item:");
  if (!retiradoPor || !retiradoPor.trim()) return;

  try {
    await api(`/itens/${id}/devolver`, { metodo: "PATCH", corpo: { retiradoPor: retiradoPor.trim() } });
    mostrarFeedback("Devolução registrada com sucesso.");
    await atualizarMuralEEstatisticas();
  } catch (erro) {
    mostrarFeedback(erro.message, "erro");
  }
}

async function excluirItem(id) {
  if (!confirm("Deseja realmente excluir este item do mural?")) return;

  try {
    await api(`/itens/${id}`, { metodo: "DELETE" });
    if (inputId.value === id) await resetarFormulario();
    mostrarFeedback("Item excluído.");
    await atualizarMuralEEstatisticas();
  } catch (erro) {
    mostrarFeedback(erro.message, "erro");
  }
}

function resetarFormulario() {
  formItem.reset();
  inputId.value = "";
  formTitulo.textContent = "Cadastrar Item";
  btnCancelar.classList.add("oculto");
  return carregarCategoriasELocais("", "");
}

// =====================================================================
// GAVETA LATERAL (z-index 50)
// =====================================================================

function atualizarTravaDeRolagem() {
  document.body.classList.toggle("sem-rolagem", gavetaAberta() || modalAberto());
}

function abrirGaveta() {
  focoAntesDaGaveta = document.activeElement;
  gaveta.classList.add("aberta");
  gaveta.setAttribute("aria-hidden", "false");
  backdrop.classList.add("visivel");
  atualizarTravaDeRolagem();
  btnFecharGaveta.focus();
}

function fecharGaveta() {
  gaveta.classList.remove("aberta");
  gaveta.setAttribute("aria-hidden", "true");
  backdrop.classList.remove("visivel");
  atualizarTravaDeRolagem();
  focoAntesDaGaveta?.focus();
}

// Alterna entre as abas "categorias" e "locais".
function trocarAba(nomeAba) {
  for (const aba of abas) {
    const ativa = aba.dataset.aba === nomeAba;
    aba.classList.toggle("ativa", ativa);
    aba.setAttribute("aria-selected", String(ativa));
  }
  for (const [nome, painel] of Object.entries(paineis)) {
    painel.classList.toggle("oculto", nome !== nomeAba);
  }
}

// =====================================================================
// MODAL CENTRALIZADO (z-index 60): criar / editar / confirmar exclusão
// =====================================================================

function mostrarErroModal(mensagem) {
  modalErro.textContent = mensagem;
  modalErro.classList.remove("oculto");
}

function limparErroModal() {
  modalErro.textContent = "";
  modalErro.classList.add("oculto");
}

// Desabilita os botões enquanto a requisição está em andamento
// (evita cliques duplos e cadastros repetidos).
function definirModalOcupado(ocupado) {
  btnModalSalvar.disabled = ocupado;
  btnModalExcluir.disabled = ocupado;
}

function abrirModal(tipo, modo, registro = null) {
  modalEstado = { tipo, modo, id: registro?._id ?? null };
  const ehCategoria = tipo === "categoria";
  const excluir = modo === "excluir";

  limparErroModal();
  definirModalOcupado(false);
  formModal.classList.toggle("oculto", excluir);
  blocoConfirmar.classList.toggle("oculto", !excluir);

  if (excluir) {
    modalTitulo.textContent = ehCategoria ? "Excluir Categoria" : "Excluir Local";
    modalMensagem.textContent =
      `Deseja realmente excluir ${ehCategoria ? "a categoria" : "o local"} “${registro.nome}”?`;
  } else {
    const rotulo = ehCategoria ? "Categoria" : "Local";
    modalTitulo.textContent = modo === "criar" ? `${ehCategoria ? "Nova" : "Novo"} ${rotulo}` : `Editar ${rotulo}`;
    modalLabelNome.textContent = ehCategoria ? "Nome da categoria" : "Nome do local";
    modalNome.placeholder = ehCategoria ? "Ex: Eletrônicos" : "Ex: Bloco A - Sala 204";
    campoModalRef.classList.toggle("oculto", ehCategoria); // referência só existe em Local
    modalNome.value = registro?.nome ?? ""; // na edição já vem preenchido
    modalRef.value = registro?.referencia ?? "";
  }

  focoAntesDoModal = document.activeElement;
  modalOverlay.classList.remove("oculto");
  atualizarTravaDeRolagem();
  (excluir ? btnModalExcluir : modalNome).focus();
}

// Fecha só o modal: a gaveta continua aberta por trás.
function fecharModal() {
  modalOverlay.classList.add("oculto");
  limparErroModal();
  atualizarTravaDeRolagem();
  focoAntesDoModal?.focus();
}

// Depois de salvar/excluir: recarrega listas, selects, mural e estatísticas.
async function sincronizarTela(categoriaSelecionada, localSelecionado) {
  try {
    await carregarCategoriasELocais(categoriaSelecionada, localSelecionado);
    await atualizarMuralEEstatisticas();
  } catch (erro) {
    mostrarFeedback(erro.message, "erro");
  }
}

// Salvar (criar ou editar) categoria/local.
async function salvarModal() {
  const { tipo, modo, id } = modalEstado;
  const nome = modalNome.value.trim();
  if (!nome) {
    modalNome.focus();
    return mostrarErroModal(`Informe o nome ${tipo === "categoria" ? "da categoria" : "do local"}.`);
  }

  const base = tipo === "categoria" ? "/categorias" : "/locais";
  const corpo = tipo === "categoria" ? { nome } : { nome, referencia: modalRef.value.trim() };

  limparErroModal();
  definirModalOcupado(true);
  try {
    const registro = modo === "criar"
      ? await api(base, { metodo: "POST", corpo })
      : await api(`${base}/${id}`, { metodo: "PUT", corpo });

    fecharModal();

    // Registro recém-criado já fica selecionado no formulário principal.
    let categoriaSel = selectCategoria.value;
    let localSel = selectLocal.value;
    if (modo === "criar") {
      if (tipo === "categoria") categoriaSel = registro._id;
      else localSel = registro._id;
    }
    await sincronizarTela(categoriaSel, localSel);

    const nomeTipo = tipo === "categoria" ? "Categoria" : "Local";
    const feminino = tipo === "categoria";
    mostrarFeedback(`${nomeTipo} “${registro.nome}” ${modo === "criar" ? (feminino ? "adicionada" : "adicionado") : (feminino ? "atualizada" : "atualizado")}.`);
  } catch (erro) {
    mostrarErroModal(erro.message); // ex.: 409 nome duplicado
  } finally {
    definirModalOcupado(false);
  }
}

// Confirmar exclusão de categoria/local.
async function confirmarExclusao() {
  const { tipo, id } = modalEstado;
  const base = tipo === "categoria" ? "/categorias" : "/locais";

  limparErroModal();
  definirModalOcupado(true);
  try {
    await api(`${base}/${id}`, { metodo: "DELETE" });
    fecharModal();
    await sincronizarTela();
    mostrarFeedback(tipo === "categoria" ? "Categoria excluída." : "Local excluído.");
  } catch (erro) {
    // Ex.: 409 quando há itens vinculados. O modal continua aberto com a mensagem.
    mostrarErroModal(erro.message);
  } finally {
    definirModalOcupado(false);
  }
}

// Mantém o Tab dentro da camada que está no topo (modal ou gaveta).
function prenderFoco(evento, container) {
  const focaveis = [...container.querySelectorAll(
    'button, input, select, textarea, [href], [tabindex]:not([tabindex="-1"])'
  )].filter((no) => !no.disabled && no.getClientRects().length > 0);
  if (focaveis.length === 0) return;

  const primeiro = focaveis[0];
  const ultimo = focaveis[focaveis.length - 1];
  if (evento.shiftKey && document.activeElement === primeiro) {
    evento.preventDefault();
    ultimo.focus();
  } else if (!evento.shiftKey && document.activeElement === ultimo) {
    evento.preventDefault();
    primeiro.focus();
  }
}

// ---------- Eventos ----------

// Delegação de eventos no mural: um único "ouvinte" trata todos os botões.
mural.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-acao]");
  if (!btn) return;
  const { acao, id } = btn.dataset;
  if (acao === "devolver") devolverItem(id);
  if (acao === "editar") prepararEdicao(id);
  if (acao === "excluir") excluirItem(id);
});

// Cadastro / edição de item (POST se não há id, PUT se há).
formItem.addEventListener("submit", async (e) => {
  e.preventDefault();

  const id = inputId.value;
  const payload = {
    descricao: inputDescricao.value.trim(),
    categoria: selectCategoria.value,
    local: selectLocal.value,
    detalheLocal: inputDetalheLocal.value.trim(),
    status: selectStatus.value
  };

  if (!payload.categoria || !payload.local) {
    return mostrarFeedback("Selecione uma categoria e um local antes de salvar.", "erro");
  }

  try {
    await api(id ? `/itens/${id}` : "/itens", { metodo: id ? "PUT" : "POST", corpo: payload });
    mostrarFeedback(id ? "Item atualizado com sucesso." : "Item cadastrado no mural.");
    await resetarFormulario();
    await atualizarMuralEEstatisticas();
  } catch (erro) {
    mostrarFeedback(erro.message, "erro");
  }
});

btnCancelar.addEventListener("click", resetarFormulario);
filtroStatus.addEventListener("change", carregarItens);
filtroCategoria.addEventListener("change", carregarItens);

// --- Gaveta ---
btnAbrirGaveta.addEventListener("click", abrirGaveta);
btnFecharGaveta.addEventListener("click", fecharGaveta);

// Clique no fundo escuro: fecha primeiro o modal (se aberto); senão, a gaveta.
backdrop.addEventListener("click", () => (modalAberto() ? fecharModal() : fecharGaveta()));

for (const aba of abas) {
  aba.addEventListener("click", () => trocarAba(aba.dataset.aba));
}

// Botões "+ Nova/Novo", "Editar" e "Excluir" dentro da gaveta.
gaveta.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-acao]");
  if (!btn) return;
  const { acao, tipo, id } = btn.dataset;

  if (acao === "novo") return abrirModal(tipo, "criar");

  const lista = tipo === "categoria" ? estado.categorias : estado.locais;
  const registro = lista.find((r) => r._id === id);
  if (registro) abrirModal(tipo, acao, registro); // acao já é "editar" ou "excluir"
});

// --- Modal ---
formModal.addEventListener("submit", (e) => {
  e.preventDefault();
  salvarModal();
});
btnModalExcluir.addEventListener("click", confirmarExclusao);

modalOverlay.addEventListener("click", (e) => {
  // Clique no fundo escuro do modal OU em um botão "Cancelar".
  if (e.target === modalOverlay || e.target.closest("[data-fechar-modal]")) fecharModal();
});

// --- Teclado: ESC fecha primeiro o modal, depois a gaveta; Tab fica preso ---
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (modalAberto()) fecharModal();
    else if (gavetaAberta()) fecharGaveta();
    return;
  }
  if (e.key === "Tab") {
    if (modalAberto()) prenderFoco(e, modalOverlay);
    else if (gavetaAberta()) prenderFoco(e, gaveta);
  }
});

// ---------- Inicialização ----------
carregarCategoriasELocais("", "")
  .then(atualizarMuralEEstatisticas)
  .catch((erro) => mostrarFeedback(erro.message || "Erro ao inicializar o mural.", "erro"));
