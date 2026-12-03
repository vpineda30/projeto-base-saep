import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { erroNaoAutorizado } from "../autenticacao/segredo-jwt.js";

export class MiddlewareAutenticacao {
  constructor(private readonly segredo: string) {}

  verificar: RequestHandler = (requisicao, _resposta, proximo) => {
    const autorizacao = requisicao.header("authorization");
    const correspondencia = autorizacao?.match(/^Bearer\s+(.+)$/i);
    if (!correspondencia) {
      proximo(erroNaoAutorizado());
      return;
    }

    let conteudoToken: string | jwt.JwtPayload;
    try {
      conteudoToken = jwt.verify(correspondencia[1], this.segredo);
    } catch {
      proximo(erroNaoAutorizado("Token inválido ou expirado."));
      return;
    }

    if (
      typeof conteudoToken === "string" ||
      !conteudoToken.sub ||
      !/^[1-9]\d*$/.test(conteudoToken.sub) ||
      !Number.isSafeInteger(Number(conteudoToken.sub))
    ) {
      proximo(erroNaoAutorizado("Token inválido."));
      return;
    }

    requisicao.autenticacao = { pacienteId: Number(conteudoToken.sub) };
    proximo();
  };
}
