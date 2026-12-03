import "dotenv/config";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { obterSegredoJwt } from "./autenticacao/segredo-jwt.js";
import { ControladorAgendamento } from "./controllers/agendamento-controlador.js";
import { ControladorAutenticacao } from "./controllers/autenticacao-controlador.js";
import { ControladorMedico } from "./controllers/medico-controlador.js";
import { ControladorPaciente } from "./controllers/paciente-controlador.js";
import { banco } from "./banco-de-dados/cliente-prisma.js";
import { MiddlewareAutenticacao } from "./middleware/autenticacao-middleware.js";
import { RepositorioAgendamento } from "./repositories/agendamento-repositorio.js";
import { RepositorioMedico } from "./repositories/medico-repositorio.js";
import { RepositorioPaciente } from "./repositories/paciente-repositorio.js";
import { ServicoAgendamento } from "./services/agendamento-servico.js";
import { ServicoAutenticacao } from "./services/autenticacao-servico.js";
import { ServicoMedico } from "./services/medico-servico.js";
import { ServicoPaciente } from "./services/paciente-servico.js";

const aplicacao = express();
const origensWebPermitidas = [
  process.env.WEB_ORIGIN,
  "http://localhost:5500",
  "http://127.0.0.1:5500",
  "http://localhost:5501",
  "http://127.0.0.1:5501",
].filter((origem): origem is string => Boolean(origem));

aplicacao.use(cors({ origin: origensWebPermitidas }));
aplicacao.use(express.json());

const repositorioPaciente = new RepositorioPaciente(banco);
const repositorioMedico = new RepositorioMedico(banco);
const repositorioAgendamento = new RepositorioAgendamento(banco);

const servicoPaciente = new ServicoPaciente(repositorioPaciente);
const servicoMedico = new ServicoMedico(repositorioMedico);
const servicoAgendamento = new ServicoAgendamento(
  repositorioAgendamento,
  repositorioPaciente,
  repositorioMedico,
);

const segredoJwt = obterSegredoJwt();
const controladorPaciente = new ControladorPaciente(servicoPaciente);
const controladorMedico = new ControladorMedico(servicoMedico);
const controladorAgendamento = new ControladorAgendamento(servicoAgendamento);
const controladorAutenticacao = new ControladorAutenticacao(
  new ServicoAutenticacao(repositorioPaciente, segredoJwt),
);

aplicacao.get("/saude", (_requisicao, resposta) => {
  resposta.json({ estado: "ok" });
});

aplicacao.post("/autenticacao/login", controladorAutenticacao.entrar);
aplicacao.post("/pacientes", controladorPaciente.criar);

aplicacao.use(new MiddlewareAutenticacao(segredoJwt).verificar);

aplicacao.get("/pacientes", controladorPaciente.listar);
aplicacao.get(
  "/pacientes/:id/historico",
  controladorAgendamento.buscarHistoricoPaciente,
);
aplicacao.get("/pacientes/:id", controladorPaciente.buscarPorId);
aplicacao.patch("/pacientes/:id", controladorPaciente.atualizar);
aplicacao.delete("/pacientes/:id", controladorPaciente.excluir);

aplicacao.post("/medicos", controladorMedico.criar);
aplicacao.get("/medicos", controladorMedico.listar);
aplicacao.get(
  "/medicos/:id/horarios",
  controladorMedico.buscarHorariosDisponiveis,
);
aplicacao.get("/medicos/:id", controladorMedico.buscarPorId);
aplicacao.patch("/medicos/:id", controladorMedico.atualizar);
aplicacao.delete("/medicos/:id", controladorMedico.excluir);

aplicacao.post("/agendamentos", controladorAgendamento.criar);
aplicacao.get("/agendamentos", controladorAgendamento.listar);
aplicacao.get("/agendamentos/:id", controladorAgendamento.buscarPorId);
aplicacao.patch("/agendamentos/:id", controladorAgendamento.reagendar);
aplicacao.patch("/agendamentos/:id/cancelar", controladorAgendamento.cancelar);
aplicacao.patch("/agendamentos/:id/concluir", controladorAgendamento.concluir);

aplicacao.use((_requisicao, resposta) => {
  resposta.status(404).json({ mensagem: "Rota não encontrada." });
});

const responderErro: ErrorRequestHandler = (erro, _requisicao, resposta, proximo) => {
  if (resposta.headersSent) {
    proximo(erro);
    return;
  }

  let status = 500;
  if (typeof erro === "object" && erro !== null) {
    const codigo =
      "statusCode" in erro && typeof erro.statusCode === "number"
        ? erro.statusCode
        : "status" in erro && typeof erro.status === "number"
          ? erro.status
          : 500;
    if (Number.isInteger(codigo) && codigo >= 400 && codigo <= 599) {
      status = codigo;
    }
  }

  if (status >= 500) {
    console.error("Erro interno na API:", erro);
    resposta
      .status(status)
      .json({ mensagem: "Não foi possível concluir a operação. Tente novamente." });
    return;
  }

  const mensagemErro =
    erro instanceof Error ? erro.message : "Não foi possível processar a solicitação.";
  resposta.status(status).json({ mensagem: mensagemErro });
};

aplicacao.use(responderErro);

async function iniciarServidor() {
  const porta = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
    throw new Error("PORT deve ser um número entre 1 e 65535.");
  }

  await banco.$connect();
  aplicacao.listen(porta, () => {
    console.log(`API de agendamentos disponível na porta ${porta}.`);
  });
}

void iniciarServidor().catch(async (erro: unknown) => {
  console.error("Não foi possível iniciar a API:", erro);
  await banco.$disconnect();
  process.exitCode = 1;
});
