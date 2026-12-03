import { compare } from "bcryptjs";
import jwt from "jsonwebtoken";
import criarErroHttp from "http-errors";
import { RepositorioPaciente } from "../repositories/paciente-repositorio.js";
import { normalizarCpf } from "./paciente-servico.js";

export class ServicoAutenticacao {
  constructor(
    private readonly pacientes: RepositorioPaciente,
    private readonly segredoJwt: string,
  ) {}

  async entrar(entrada: unknown) {
    if (typeof entrada !== "object" || entrada === null || Array.isArray(entrada)) {
      throw criarErroHttp(400, "O corpo da requisição deve ser um objeto JSON.");
    }

    const corpo = entrada as Record<string, unknown>;
    if (typeof corpo.senha !== "string") {
      throw criarErroHttp(400, "Informe CPF e senha.");
    }
    const cpf = normalizarCpf(corpo.cpf);
    const paciente = await this.pacientes.buscarParaLogin(cpf);
    if (
      !paciente ||
      !paciente.senhaHash ||
      !(await compare(corpo.senha, paciente.senhaHash))
    ) {
      throw criarErroHttp(401, "CPF ou senha inválidos.");
    }

    const token = jwt.sign({}, this.segredoJwt, {
      subject: String(paciente.id),
      expiresIn: "8h",
    });

    return {
      token,
      paciente: { id: paciente.id, nome: paciente.nome, cpf: paciente.cpf },
    };
  }
}
