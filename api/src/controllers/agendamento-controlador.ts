import type { RequestHandler } from "express";
import criarErroHttp from "http-errors";
import { ServicoAgendamento } from "../services/agendamento-servico.js";

function validarId(valor: string | string[]): number {
  const id = Number(valor);
  if (!/^[1-9]\d*$/.test(String(valor)) || !Number.isSafeInteger(id)) {
    throw criarErroHttp(400, "Identificador inválido.");
  }
  return id;
}

export class ControladorAgendamento {
  constructor(private readonly agendamentos: ServicoAgendamento) {}

  criar: RequestHandler = async (requisicao, resposta) => {
    const agendamento = await this.agendamentos.criar(requisicao.body);
    resposta.status(201).json(agendamento);
  };

  listar: RequestHandler = async (requisicao, resposta) => {
    resposta.json(
      await this.agendamentos.listar({
        pacienteId: requisicao.query.pacienteId,
        medicoId: requisicao.query.medicoId,
        status: requisicao.query.status,
      }),
    );
  };

  buscarPorId: RequestHandler = async (requisicao, resposta) => {
    resposta.json(
      await this.agendamentos.buscarPorId(validarId(requisicao.params.id)),
    );
  };

  buscarHistoricoPaciente: RequestHandler = async (requisicao, resposta) => {
    resposta.json(
      await this.agendamentos.buscarHistoricoPaciente(
        validarId(requisicao.params.id),
      ),
    );
  };

  reagendar: RequestHandler = async (requisicao, resposta) => {
    resposta.json(
      await this.agendamentos.reagendar(
        validarId(requisicao.params.id),
        requisicao.body,
      ),
    );
  };

  cancelar: RequestHandler = async (requisicao, resposta) => {
    resposta.json(
      await this.agendamentos.cancelar(validarId(requisicao.params.id)),
    );
  };

  concluir: RequestHandler = async (requisicao, resposta) => {
    resposta.json(
      await this.agendamentos.concluir(validarId(requisicao.params.id)),
    );
  };
}
