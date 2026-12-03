const chaveToken = "clinica.token";
const chavePaciente = "clinica.paciente";
const chaveApi = "clinica.api";
const diasSemana = ["DOMINGO", "SEGUNDA", "TERCA", "QUARTA", "QUINTA", "SEXTA", "SABADO"];
const nomesDias = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

let token = sessionStorage.getItem(chaveToken);
let pacienteAtual = lerJson(sessionStorage.getItem(chavePaciente), null);
let pacientes = [];
let medicos = [];
let agendamentos = [];
let horariosMedico = [];
let temporizadorMensagem;

const elemento = (id) => document.getElementById(id);
const telaAutenticacao = elemento("tela-autenticacao");
const telaPainel = elemento("tela-painel");
const mensagem = elemento("mensagem-global");
const urlApi = elemento("url-api");

function lerJson(valor, alternativa) {
  try {
    return valor ? JSON.parse(valor) : alternativa;
  } catch {
    return alternativa;
  }
}

function escapar(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (caractere) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[caractere]);
}

function enderecoApi() {
  const endereco = urlApi.value.trim().replace(/\/+$/, "");
  if (!endereco) {
    throw new Error("Informe o endereço da API.");
  }
  try {
    new URL(endereco);
  } catch {
    throw new Error("O endereço da API não é válido.");
  }
  localStorage.setItem(chaveApi, endereco);
  return endereco;
}

async function chamarApi(caminho, opcoes = {}) {
  const cabecalhos = new Headers(opcoes.headers || {});
  const tokenAtual = sessionStorage.getItem(chaveToken);
  if (tokenAtual) {
    cabecalhos.set("Authorization", `Bearer ${tokenAtual}`);
  }
  if (opcoes.body !== undefined) {
    cabecalhos.set("Content-Type", "application/json");
  }

  let resposta;
  try {
    resposta = await fetch(`${enderecoApi()}${caminho}`, {
      ...opcoes,
      headers: cabecalhos,
    });
  } catch {
    throw new Error("Não foi possível conectar à API. Verifique o endereço e se o servidor está ativo.");
  }

  const texto = await resposta.text();
  let dados = null;
  if (texto) {
    try {
      dados = JSON.parse(texto);
    } catch {
      dados = null;
    }
  }

  if (!resposta.ok) {
    if (resposta.status === 401 && tokenAtual) {
      encerrarSessao();
    }
    throw new Error(
      dados?.mensagem ||
      dados?.erro ||
      dados?.error ||
      dados?.message ||
      "Não foi possível concluir a solicitação.",
    );
  }
  return dados;
}

function mostrarMensagem(texto, tipo = "sucesso") {
  clearTimeout(temporizadorMensagem);
  mensagem.textContent = texto;
  mensagem.classList.toggle("mensagem-global--erro", tipo === "erro");
  mensagem.setAttribute("role", tipo === "erro" ? "alert" : "status");
  mensagem.setAttribute("aria-live", tipo === "erro" ? "assertive" : "polite");
  mensagem.hidden = false;
  temporizadorMensagem = setTimeout(() => {
    mensagem.hidden = true;
  }, tipo === "erro" ? 8000 : 4500);
}

function tratarErro(erro) {
  mostrarMensagem(erro instanceof Error ? erro.message : "Ocorreu um erro inesperado.", "erro");
}

function dataFormatada(valor, incluirHora = true) {
  if (!valor) return "—";
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", incluirHora
    ? { dateStyle: "short", timeStyle: "short" }
    : { dateStyle: "short" }).format(data);
}

function dataLocalParaEntrada(valor) {
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return "";
  const dois = (numero) => String(numero).padStart(2, "0");
  return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}T${dois(data.getHours())}:${dois(data.getMinutes())}`;
}

function dataEntradaParaUtc(valor) {
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) {
    throw new Error("Informe uma data e horário válidos.");
  }
  return data.toISOString();
}

function definirEstadoApi(online) {
  const estado = elemento("estado-api");
  estado.classList.toggle("estado-api--online", online);
  estado.classList.toggle("estado-api--offline", !online);
  estado.innerHTML = `<span class="estado-api__ponto"></span>${online ? "API conectada" : "API indisponível"}`;
}

async function verificarApi() {
  try {
    await chamarApi("/saude");
    definirEstadoApi(true);
  } catch {
    definirEstadoApi(false);
  }
}

function mostrarPainel() {
  telaAutenticacao.hidden = true;
  telaPainel.hidden = false;
  elemento("botao-sair").hidden = false;
  const nome = pacienteAtual?.nome || "Paciente";
  elemento("nome-usuario").textContent = nome;
  elemento("avatar-paciente").textContent = nome.trim().charAt(0).toUpperCase() || "P";
}

function mostrarAutenticacao() {
  telaPainel.hidden = true;
  telaAutenticacao.hidden = false;
  elemento("botao-sair").hidden = true;
}

function encerrarSessao() {
  token = null;
  pacienteAtual = null;
  sessionStorage.removeItem(chaveToken);
  sessionStorage.removeItem(chavePaciente);
  mostrarAutenticacao();
}

function definirAba(nome) {
  document.querySelectorAll("[data-aba]").forEach((botao) => {
    const ativa = botao.dataset.aba === nome;
    botao.classList.toggle("aba--ativa", ativa);
    botao.setAttribute("aria-selected", String(ativa));
  });
  elemento("form-entrar").hidden = nome !== "entrar";
  elemento("form-cadastro").hidden = nome !== "cadastro";
}

function abrirTela(nome) {
  document.querySelectorAll(".conteudo__tela").forEach((tela) => {
    tela.hidden = tela.id !== `tela-${nome}`;
  });
  document.querySelectorAll("[data-tela]").forEach((botao) => {
    botao.classList.toggle("navegacao__item--ativa", botao.dataset.tela === nome);
  });
  if (nome === "pacientes") carregarPacientes();
  if (nome === "medicos") carregarMedicos();
  if (nome === "agendamentos") carregarAgendamentos();
  if (nome === "visao-geral") carregarResumo();
}

async function carregarDados() {
  mostrarPainel();
  try {
    await Promise.all([carregarPacientes(), carregarMedicos(), carregarAgendamentos()]);
    atualizarSeletores();
    atualizarResumo();
    renderizarProximosAgendamentos();
  } catch (erro) {
    tratarErro(erro);
  }
}

function atualizarResumo() {
  elemento("resumo-pacientes").textContent = String(pacientes.length);
  elemento("resumo-medicos").textContent = String(medicos.length);
  elemento("resumo-agendamentos").textContent = String(
    agendamentos.filter((agendamento) => agendamento.status === "AGENDADA").length,
  );
}

function renderizarProximosAgendamentos() {
  const proximos = agendamentos
    .filter((agendamento) => agendamento.status === "AGENDADA" && new Date(agendamento.inicioEm) >= new Date())
    .sort((a, b) => new Date(a.inicioEm) - new Date(b.inicioEm))
    .slice(0, 5);
  const destino = elemento("proximos-agendamentos");
  if (proximos.length === 0) {
    destino.className = "lista-vazia";
    destino.textContent = "Nenhuma consulta futura encontrada.";
    return;
  }
  destino.className = "lista-proximas";
  destino.innerHTML = proximos.map((agendamento) => `
    <div class="consulta-proxima">
      <div class="consulta-proxima__data">${escapar(dataFormatada(agendamento.inicioEm))}</div>
      <div class="consulta-proxima__pessoas">
        <strong>${escapar(agendamento.paciente?.nome || `Paciente ${agendamento.pacienteId}`)}</strong>
        <span>${escapar(agendamento.medico?.nome || `Médico ${agendamento.medicoId}`)} · ${escapar(agendamento.medico?.especialidade || "")}</span>
      </div>
      <span class="selo-status selo-status--AGENDADA">Agendada</span>
    </div>
  `).join("");
}

function linhasVazias(colunas, texto) {
  return `<tr><td colspan="${colunas}" class="estado-vazio">${escapar(texto)}</td></tr>`;
}

async function carregarPacientes() {
  pacientes = await chamarApi("/pacientes");
  elemento("tabela-pacientes").innerHTML = pacientes.length
    ? pacientes.map((paciente) => `
      <tr>
        <td class="celula-principal">${escapar(paciente.nome)}</td>
        <td>${escapar(paciente.cpf || "—")}</td>
        <td><div class="acoes-tabela">
          <button class="botao-acao" data-acao="editar-paciente" data-id="${paciente.id}">Editar</button>
          <button class="botao-acao" data-acao="historico-paciente" data-id="${paciente.id}">Histórico</button>
          <button class="botao-acao botao-acao--perigo" data-acao="excluir-paciente" data-id="${paciente.id}">Excluir</button>
        </div></td>
      </tr>
    `).join("")
    : linhasVazias(3, "Nenhum paciente cadastrado.");
  atualizarSeletores();
  atualizarResumo();
}

async function carregarMedicos() {
  medicos = await chamarApi("/medicos");
  elemento("tabela-medicos").innerHTML = medicos.length
    ? medicos.map((medico) => `
      <tr>
        <td class="celula-principal">${escapar(medico.nome)}</td>
        <td>${escapar(medico.especialidade)}</td>
        <td><div class="acoes-tabela">
          <button class="botao-acao" data-acao="editar-medico" data-id="${medico.id}">Editar</button>
          <button class="botao-acao botao-acao--perigo" data-acao="excluir-medico" data-id="${medico.id}">Excluir</button>
        </div></td>
      </tr>
    `).join("")
    : linhasVazias(3, "Nenhum médico cadastrado.");
  atualizarSeletores();
  atualizarResumo();
}

async function carregarAgendamentos(filtros = {}) {
  const parametros = new URLSearchParams();
  Object.entries(filtros).forEach(([chave, valor]) => {
    if (valor) parametros.set(chave, valor);
  });
  const consulta = parametros.size ? `?${parametros.toString()}` : "";
  agendamentos = await chamarApi(`/agendamentos${consulta}`);
  renderizarAgendamentos();
  atualizarResumo();
  renderizarProximosAgendamentos();
}

function renderizarAgendamentos() {
  elemento("tabela-agendamentos").innerHTML = agendamentos.length
    ? agendamentos.map((agendamento) => `
      <tr>
        <td>${escapar(dataFormatada(agendamento.inicioEm))}</td>
        <td class="celula-principal">${escapar(agendamento.paciente?.nome || `Paciente ${agendamento.pacienteId}`)}</td>
        <td>${escapar(agendamento.medico?.nome || `Médico ${agendamento.medicoId}`)}</td>
        <td><span class="selo-status selo-status--${escapar(agendamento.status)}">${escapar(rotuloStatus(agendamento.status))}</span></td>
        <td><div class="acoes-tabela">
          <button class="botao-acao" data-acao="detalhes-agendamento" data-id="${agendamento.id}">Ver</button>
          ${agendamento.status === "AGENDADA" ? `
            <button class="botao-acao" data-acao="reagendar" data-id="${agendamento.id}">Reagendar</button>
            <button class="botao-acao botao-acao--perigo" data-acao="cancelar-agendamento" data-id="${agendamento.id}">Cancelar</button>
            <button class="botao-acao" data-acao="concluir-agendamento" data-id="${agendamento.id}">Concluir</button>
          ` : ""}
        </div></td>
      </tr>
    `).join("")
    : linhasVazias(5, "Nenhum agendamento encontrado.");
}

function rotuloStatus(status) {
  return { AGENDADA: "Agendada", CANCELADA: "Cancelada", CONCLUIDA: "Concluída" }[status] || status;
}

function atualizarSeletores() {
  const opcoesPacientes = pacientes.map((paciente) =>
    `<option value="${paciente.id}">${escapar(paciente.nome)} · ${escapar(paciente.cpf || "")}</option>`,
  ).join("");
  const opcoesMedicos = medicos.map((medico) =>
    `<option value="${medico.id}">${escapar(medico.nome)} · ${escapar(medico.especialidade)}</option>`,
  ).join("");

  ["paciente-agendamento", "filtro-paciente"].forEach((id) => {
    const seletor = elemento(id);
    const valorAnterior = seletor.value;
    seletor.innerHTML = `<option value="">${id === "filtro-paciente" ? "Todos os pacientes" : "Selecione um paciente"}</option>${opcoesPacientes}`;
    if ([...seletor.options].some((opcao) => opcao.value === valorAnterior)) {
      seletor.value = valorAnterior;
    }
  });
  ["medico-agendamento", "filtro-medico", "medico-disponibilidade"].forEach((id) => {
    const seletor = elemento(id);
    const valorAnterior = seletor.value;
    seletor.innerHTML = `<option value="">${id === "filtro-medico" ? "Todos os médicos" : "Selecione um médico"}</option>${opcoesMedicos}`;
    if ([...seletor.options].some((opcao) => opcao.value === valorAnterior)) {
      seletor.value = valorAnterior;
    }
  });
}

function limparFormularioPaciente() {
  elemento("form-paciente").reset();
  elemento("paciente-id").value = "";
  elemento("titulo-form-paciente").textContent = "Novo paciente";
  elemento("cancelar-edicao-paciente").hidden = true;
  elemento("senha-paciente").required = true;
  elemento("historico-paciente").hidden = true;
}

function limparFormularioMedico() {
  elemento("form-medico").reset();
  elemento("medico-id").value = "";
  elemento("titulo-form-medico").textContent = "Novo médico";
  elemento("cancelar-edicao-medico").hidden = true;
  horariosMedico = [];
  renderizarHorariosMedico();
}

function traduzirDia(dia) {
  if (typeof dia === "number") return nomesDias[dia];
  const indice = diasSemana.indexOf(dia);
  return indice >= 0 ? nomesDias[indice] : dia;
}

function renderizarHorariosMedico() {
  const lista = elemento("lista-horarios");
  if (!horariosMedico.length) {
    lista.innerHTML = '<li class="texto-suave">Nenhum horário adicionado.</li>';
    return;
  }
  lista.innerHTML = horariosMedico.map((horario, indice) => `
    <li>
      <span>${escapar(traduzirDia(horario.diaSemana))} · ${escapar(horario.inicio)}–${escapar(horario.fim)}</span>
      <button class="remover-horario" type="button" data-remover-horario="${indice}" aria-label="Remover horário">×</button>
    </li>
  `).join("");
}

function abrirEdicaoPaciente(id) {
  return (async () => {
    const paciente = await chamarApi(`/pacientes/${id}`);
    elemento("paciente-id").value = paciente.id;
    elemento("nome-paciente").value = paciente.nome || "";
    elemento("cpf-paciente").value = paciente.cpf || "";
    elemento("senha-paciente").value = "";
    elemento("senha-paciente").required = false;
    elemento("titulo-form-paciente").textContent = "Editar paciente";
    elemento("cancelar-edicao-paciente").hidden = false;
    elemento("form-paciente").scrollIntoView({ behavior: "smooth", block: "center" });
  })();
}

async function mostrarHistoricoPaciente(id) {
  const [paciente, historico] = await Promise.all([
    chamarApi(`/pacientes/${id}`),
    chamarApi(`/pacientes/${id}/historico`),
  ]);
  const destino = elemento("historico-paciente");
  destino.hidden = false;
  destino.innerHTML = `
    <h3>Histórico de ${escapar(paciente.nome)}</h3>
    ${historico.length ? `
      <div class="tabela-rolagem"><table>
        <thead><tr><th>Data</th><th>Médico</th><th>Status</th></tr></thead>
        <tbody>${historico.map((item) => `
          <tr><td>${escapar(dataFormatada(item.inicioEm))}</td><td>${escapar(item.medico?.nome || "—")}</td><td>${escapar(rotuloStatus(item.status))}</td></tr>
        `).join("")}</tbody>
      </table></div>
    ` : '<p class="texto-suave">Este paciente ainda não possui consultas.</p>'}
  `;
}

async function abrirEdicaoMedico(id) {
  const medico = await chamarApi(`/medicos/${id}`);
  elemento("medico-id").value = medico.id;
  elemento("nome-medico").value = medico.nome || "";
  elemento("especialidade-medico").value = medico.especialidade || "";
  horariosMedico = (medico.horarios || []).map((horario) => ({
    diaSemana: diasSemana.indexOf(horario.diaSemana),
    inicio: horario.horaInicio,
    fim: horario.horaFim,
  }));
  renderizarHorariosMedico();
  elemento("titulo-form-medico").textContent = "Editar médico";
  elemento("cancelar-edicao-medico").hidden = false;
  elemento("form-medico").scrollIntoView({ behavior: "smooth", block: "center" });
}

async function abrirDetalhesAgendamento(id) {
  const agendamento = await chamarApi(`/agendamentos/${id}`);
  elemento("detalhes-agendamento").innerHTML = `
    <div class="detalhe-linha"><span>Data e hora</span><strong>${escapar(dataFormatada(agendamento.inicioEm))}</strong></div>
    <div class="detalhe-linha"><span>Paciente</span><strong>${escapar(agendamento.paciente?.nome || "—")}</strong></div>
    <div class="detalhe-linha"><span>CPF</span><strong>${escapar(agendamento.paciente?.cpf || "—")}</strong></div>
    <div class="detalhe-linha"><span>Médico</span><strong>${escapar(agendamento.medico?.nome || "—")}</strong></div>
    <div class="detalhe-linha"><span>Especialidade</span><strong>${escapar(agendamento.medico?.especialidade || "—")}</strong></div>
    <div class="detalhe-linha"><span>Status</span><strong>${escapar(rotuloStatus(agendamento.status))}</strong></div>
  `;
  elemento("dialogo-agendamento").showModal();
}

async function carregarResumo() {
  if (!token) return;
  await Promise.all([carregarPacientes(), carregarMedicos(), carregarAgendamentos()]);
}

elemento("url-api").value = localStorage.getItem(chaveApi) || "http://localhost:3000";
elemento("url-api").addEventListener("change", () => {
  localStorage.setItem(chaveApi, elemento("url-api").value.trim().replace(/\/+$/, ""));
  verificarApi();
});

document.querySelectorAll("[data-aba]").forEach((botao) => {
  botao.addEventListener("click", () => definirAba(botao.dataset.aba));
});

document.querySelectorAll("[data-tela]").forEach((botao) => {
  botao.addEventListener("click", () => abrirTela(botao.dataset.tela));
});

document.querySelectorAll("[data-abrir-tela]").forEach((botao) => {
  botao.addEventListener("click", () => abrirTela(botao.dataset.abrirTela));
});

elemento("form-entrar").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const botao = evento.currentTarget.querySelector('button[type="submit"]');
  botao.disabled = true;
  try {
    const resultado = await chamarApi("/autenticacao/login", {
      method: "POST",
      body: JSON.stringify({
        cpf: elemento("cpf-entrada").value,
        senha: elemento("senha-entrada").value,
      }),
    });
    token = resultado.token;
    pacienteAtual = resultado.paciente;
    sessionStorage.setItem(chaveToken, token);
    sessionStorage.setItem(chavePaciente, JSON.stringify(pacienteAtual));
    await carregarDados();
    mostrarMensagem("Acesso realizado com sucesso.");
  } catch (erro) {
    tratarErro(erro);
  } finally {
    botao.disabled = false;
  }
});

elemento("form-cadastro").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const botao = evento.currentTarget.querySelector('button[type="submit"]');
  botao.disabled = true;
  try {
    await chamarApi("/pacientes", {
      method: "POST",
      body: JSON.stringify({
        nome: elemento("nome-cadastro").value,
        cpf: elemento("cpf-cadastro").value,
        senha: elemento("senha-cadastro").value,
      }),
    });
    const cpf = elemento("cpf-cadastro").value;
    elemento("form-cadastro").reset();
    elemento("cpf-entrada").value = cpf;
    definirAba("entrar");
    mostrarMensagem("Cadastro criado. Entre com seu CPF e senha.");
  } catch (erro) {
    tratarErro(erro);
  } finally {
    botao.disabled = false;
  }
});

elemento("botao-sair").addEventListener("click", encerrarSessao);

elemento("form-paciente").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const id = elemento("paciente-id").value;
  const dados = {
    nome: elemento("nome-paciente").value,
    cpf: elemento("cpf-paciente").value,
  };
  if (elemento("senha-paciente").value) {
    dados.senha = elemento("senha-paciente").value;
  }
  try {
    await chamarApi(id ? `/pacientes/${id}` : "/pacientes", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(dados),
    });
    limparFormularioPaciente();
    await carregarPacientes();
    mostrarMensagem(id ? "Paciente atualizado." : "Paciente cadastrado.");
  } catch (erro) {
    tratarErro(erro);
  }
});

elemento("cancelar-edicao-paciente").addEventListener("click", limparFormularioPaciente);

elemento("tabela-pacientes").addEventListener("click", async (evento) => {
  const botao = evento.target.closest("[data-acao]");
  if (!botao) return;
  const id = botao.dataset.id;
  try {
    if (botao.dataset.acao === "editar-paciente") await abrirEdicaoPaciente(id);
    if (botao.dataset.acao === "historico-paciente") await mostrarHistoricoPaciente(id);
    if (botao.dataset.acao === "excluir-paciente" && confirm("Excluir este paciente?")) {
      await chamarApi(`/pacientes/${id}`, { method: "DELETE" });
      await carregarPacientes();
      mostrarMensagem("Paciente excluído.");
    }
  } catch (erro) {
    tratarErro(erro);
  }
});

elemento("adicionar-horario").addEventListener("click", () => {
  const diaSemana = Number(elemento("dia-horario").value);
  const inicio = elemento("inicio-horario").value;
  const fim = elemento("fim-horario").value;
  if (!inicio || !fim || inicio >= fim) {
    mostrarMensagem("Informe um intervalo de horário válido.", "erro");
    return;
  }
  horariosMedico.push({ diaSemana, inicio, fim });
  renderizarHorariosMedico();
});

elemento("lista-horarios").addEventListener("click", (evento) => {
  const botao = evento.target.closest("[data-remover-horario]");
  if (!botao) return;
  horariosMedico.splice(Number(botao.dataset.removerHorario), 1);
  renderizarHorariosMedico();
});

elemento("form-medico").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const id = elemento("medico-id").value;
  const dados = {
    nome: elemento("nome-medico").value,
    especialidade: elemento("especialidade-medico").value,
    agenda: horariosMedico,
  };
  try {
    await chamarApi(id ? `/medicos/${id}` : "/medicos", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(dados),
    });
    limparFormularioMedico();
    await carregarMedicos();
    mostrarMensagem(id ? "Médico atualizado." : "Médico cadastrado.");
  } catch (erro) {
    tratarErro(erro);
  }
});

elemento("cancelar-edicao-medico").addEventListener("click", limparFormularioMedico);

elemento("tabela-medicos").addEventListener("click", async (evento) => {
  const botao = evento.target.closest("[data-acao]");
  if (!botao) return;
  try {
    if (botao.dataset.acao === "editar-medico") {
      await abrirEdicaoMedico(botao.dataset.id);
    }
    if (botao.dataset.acao === "excluir-medico" && confirm("Excluir este médico?")) {
      await chamarApi(`/medicos/${botao.dataset.id}`, { method: "DELETE" });
      await carregarMedicos();
      mostrarMensagem("Médico excluído.");
    }
  } catch (erro) {
    tratarErro(erro);
  }
});

elemento("form-disponibilidade").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const medicoId = elemento("medico-disponibilidade").value;
  const data = elemento("data-disponibilidade").value;
  if (!medicoId || !data) return;
  try {
    const resultado = await chamarApi(`/medicos/${medicoId}/horarios?data=${encodeURIComponent(data)}`);
    const destino = elemento("resultado-disponibilidade");
    if (!resultado.horarios.length) {
      destino.innerHTML = '<span class="horario-livre horario-livre--vazio">Nenhum horário livre nesta data.</span>';
      return;
    }
    destino.innerHTML = resultado.horarios.map((horario) => `
      <button class="horario-livre" type="button" data-marcar-horario="${escapar(horario)}" data-medico-id="${resultado.medicoId}">
        ${escapar(dataFormatada(horario))}
      </button>
    `).join("");
  } catch (erro) {
    tratarErro(erro);
  }
});

elemento("resultado-disponibilidade").addEventListener("click", (evento) => {
  const botao = evento.target.closest("[data-marcar-horario]");
  if (!botao) return;
  abrirTela("agendamentos");
  elemento("medico-agendamento").value = botao.dataset.medicoId;
  elemento("inicio-agendamento").value = dataLocalParaEntrada(botao.dataset.marcarHorario);
  elemento("inicio-agendamento").scrollIntoView({ behavior: "smooth", block: "center" });
});

elemento("form-agendamento").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const id = elemento("agendamento-id").value;
  try {
    const inicioEm = dataEntradaParaUtc(elemento("inicio-agendamento").value);
    const dados = id
      ? { inicioEm }
      : {
        pacienteId: Number(elemento("paciente-agendamento").value),
        medicoId: Number(elemento("medico-agendamento").value),
        inicioEm,
      };
    await chamarApi(id ? `/agendamentos/${id}` : "/agendamentos", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(dados),
    });
    limparFormularioAgendamento();
    await carregarAgendamentos();
    mostrarMensagem(id ? "Agendamento reagendado." : "Consulta agendada.");
  } catch (erro) {
    tratarErro(erro);
  }
});

function limparFormularioAgendamento() {
  elemento("form-agendamento").reset();
  elemento("agendamento-id").value = "";
  elemento("titulo-form-agendamento").textContent = "Nova consulta";
  elemento("paciente-agendamento").disabled = false;
  elemento("medico-agendamento").disabled = false;
  elemento("cancelar-edicao-agendamento").hidden = true;
}

elemento("cancelar-edicao-agendamento").addEventListener("click", limparFormularioAgendamento);

elemento("form-filtros-agendamento").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  try {
    await carregarAgendamentos({
      pacienteId: elemento("filtro-paciente").value,
      medicoId: elemento("filtro-medico").value,
      status: elemento("filtro-status").value,
    });
  } catch (erro) {
    tratarErro(erro);
  }
});

elemento("tabela-agendamentos").addEventListener("click", async (evento) => {
  const botao = evento.target.closest("[data-acao]");
  if (!botao) return;
  const id = botao.dataset.id;
  try {
    if (botao.dataset.acao === "detalhes-agendamento") {
      await abrirDetalhesAgendamento(id);
    }
    if (botao.dataset.acao === "reagendar") {
      const agendamento = await chamarApi(`/agendamentos/${id}`);
      limparFormularioAgendamento();
      elemento("agendamento-id").value = agendamento.id;
      elemento("titulo-form-agendamento").textContent = "Reagendar consulta";
      elemento("paciente-agendamento").value = agendamento.pacienteId;
      elemento("medico-agendamento").value = agendamento.medicoId;
      elemento("paciente-agendamento").disabled = true;
      elemento("medico-agendamento").disabled = true;
      elemento("inicio-agendamento").value = dataLocalParaEntrada(agendamento.inicioEm);
      elemento("cancelar-edicao-agendamento").hidden = false;
      elemento("form-agendamento").scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (botao.dataset.acao === "cancelar-agendamento" && confirm("Cancelar esta consulta?")) {
      await chamarApi(`/agendamentos/${id}/cancelar`, { method: "PATCH" });
      await carregarAgendamentos();
      mostrarMensagem("Consulta cancelada; o horário foi liberado.");
    }
    if (botao.dataset.acao === "concluir-agendamento" && confirm("Marcar esta consulta como concluída?")) {
      await chamarApi(`/agendamentos/${id}/concluir`, { method: "PATCH" });
      await carregarAgendamentos();
      mostrarMensagem("Consulta concluída.");
    }
  } catch (erro) {
    tratarErro(erro);
  }
});

elemento("fechar-dialogo").addEventListener("click", () => {
  elemento("dialogo-agendamento").close();
});

document.querySelectorAll('input[inputmode="numeric"]').forEach((campo) => {
  campo.addEventListener("input", () => {
    const digitos = campo.value.replace(/\D/g, "").slice(0, 11);
    campo.value = digitos
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1-$2");
  });
});

if (urlApi.value) {
  verificarApi();
}

if (token && pacienteAtual) {
  carregarDados().catch((erro) => {
    tratarErro(erro);
  });
} else {
  encerrarSessao();
}
