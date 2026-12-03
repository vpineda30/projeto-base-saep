import type { RequestHandler } from "express";
import criarErroHttp from "http-errors";
import { ServicoMedico } from "../services/medico-servico.js";

function validarId(valor: string | string[]): number {
  const id = Number(valor);
  if (!/^[1-9]\d*$/.test(String(valor)) || !Number.isSafeInteger(id)) {
    throw criarErroHttp(400, "Identificador inválido.");
  }
  return id;
}

export class ControladorMedico {
  constructor(private readonly medicos: ServicoMedico) {}

  criar: RequestHandler = async (requisicao, resposta) => {
    const medico = await this.medicos.criar(requisicao.body);
    resposta.status(201).json(medico);
  };

  listar: RequestHandler = async (_requisicao, resposta) => {
    resposta.json(await this.medicos.listar());
  };

  buscarPorId: RequestHandler = async (requisicao, resposta) => {
    resposta.json(await this.medicos.buscarPorId(validarId(requisicao.params.id)));
  };

  atualizar: RequestHandler = async (requisicao, resposta) => {
    resposta.json(
      await this.medicos.atualizar(
        validarId(requisicao.params.id),
        requisicao.body,
      ),
    );
  };

  excluir: RequestHandler = async (requisicao, resposta) => {
    await this.medicos.excluir(validarId(requisicao.params.id));
    resposta.status(204).send();
  };

  buscarHorariosDisponiveis: RequestHandler = async (requisicao, resposta) => {
    resposta.json(
      await this.medicos.buscarHorariosDisponiveis(
        validarId(requisicao.params.id),
        requisicao.query.data,
      ),
    );
  };
}
