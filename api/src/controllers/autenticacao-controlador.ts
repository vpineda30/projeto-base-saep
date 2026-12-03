import type { RequestHandler } from "express";
import { ServicoAutenticacao } from "../services/autenticacao-servico.js";

export class ControladorAutenticacao {
  constructor(private readonly autenticacao: ServicoAutenticacao) {}

  entrar: RequestHandler = async (requisicao, resposta) => {
    resposta.json(await this.autenticacao.entrar(requisicao.body));
  };
}
