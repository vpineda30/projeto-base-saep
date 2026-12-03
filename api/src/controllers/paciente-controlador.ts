import type { RequestHandler } from "express";
import criarErroHttp from "http-errors";
import { ServicoPaciente } from "../services/paciente-servico.js";

function validarId(valor: string | string[]): number {
  const id = Number(valor);
  if (!/^[1-9]\d*$/.test(String(valor)) || !Number.isSafeInteger(id)) {
    throw criarErroHttp(400, "Identificador inválido.");
  }
  return id;
}

export class ControladorPaciente {
  constructor(private readonly pacientes: ServicoPaciente) {}

  criar: RequestHandler = async (requisicao, resposta) => {
    const paciente = await this.pacientes.criar(requisicao.body);
    resposta.status(201).json(paciente);
  };

  listar: RequestHandler = async (_requisicao, resposta) => {
    resposta.json(await this.pacientes.listar());
  };

  buscarPorId: RequestHandler = async (requisicao, resposta) => {
    resposta.json(
      await this.pacientes.buscarPorId(validarId(requisicao.params.id)),
    );
  };

  atualizar: RequestHandler = async (requisicao, resposta) => {
    resposta.json(
      await this.pacientes.atualizar(
        validarId(requisicao.params.id),
        requisicao.body,
      ),
    );
  };

  excluir: RequestHandler = async (requisicao, resposta) => {
    await this.pacientes.excluir(validarId(requisicao.params.id));
    resposta.status(204).send();
  };
}
