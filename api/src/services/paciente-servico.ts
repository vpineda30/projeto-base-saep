import { hash } from "bcryptjs";
import criarErroHttp from "http-errors";
import { Prisma } from "../generated/prisma/client.js";
import { RepositorioPaciente } from "../repositories/paciente-repositorio.js";

function paraObjeto(valor: unknown): Record<string, unknown> {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
    throw criarErroHttp(400, "O corpo da requisição deve ser um objeto JSON.");
  }
  return valor as Record<string, unknown>;
}

function textoObrigatorio(valor: unknown, campo: string, limite = 200): string {
  if (typeof valor !== "string" || valor.trim().length === 0) {
    throw criarErroHttp(400, `${campo} é obrigatório.`);
  }
  const texto = valor.trim();
  if (texto.length > limite) {
    throw criarErroHttp(400, `${campo} deve ter no máximo ${limite} caracteres.`);
  }
  return texto;
}

export function normalizarCpf(valor: unknown): string {
  if (typeof valor !== "string" || !/^[\d.-]+$/.test(valor)) {
    throw criarErroHttp(400, "CPF inválido.");
  }
  const cpf = valor.replace(/\D/g, "");
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) {
    throw criarErroHttp(400, "CPF inválido.");
  }

  const digitos = cpf.split("").map(Number);
  const calcularDigito = (quantidade: number) => {
    const soma = digitos
      .slice(0, quantidade)
      .reduce(
        (total, digito, indice) => total + digito * (quantidade + 1 - indice),
        0,
      );
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  if (calcularDigito(9) !== digitos[9] || calcularDigito(10) !== digitos[10]) {
    throw criarErroHttp(400, "CPF inválido.");
  }
  return cpf;
}

function validarSenha(valor: unknown): string {
  if (
    typeof valor !== "string" ||
    valor.length < 8 ||
    Buffer.byteLength(valor, "utf8") > 72
  ) {
    throw criarErroHttp(400, "A senha deve ter ao menos 8 caracteres e no máximo 72 bytes.");
  }
  return valor;
}

export class ServicoPaciente {
  constructor(private readonly pacientes: RepositorioPaciente) {}

  async criar(entrada: unknown) {
    const corpo = paraObjeto(entrada);
    const nome = textoObrigatorio(corpo.nome, "nome");
    const cpf = normalizarCpf(corpo.cpf);
    const senhaHash = await hash(validarSenha(corpo.senha), 12);

    try {
      return await this.pacientes.criar({ nome, cpf, senhaHash });
    } catch (erro) {
      if (
        erro instanceof Prisma.PrismaClientKnownRequestError &&
        erro.code === "P2002"
      ) {
        throw criarErroHttp(409, "Já existe um paciente cadastrado com este CPF.");
      }
      throw erro;
    }
  }

  listar() {
    return this.pacientes.listar();
  }

  async buscarPorId(id: number) {
    const paciente = await this.pacientes.buscarPorId(id);
    if (!paciente) {
      throw criarErroHttp(404, "Paciente não encontrado.");
    }
    return paciente;
  }

  async atualizar(id: number, entrada: unknown) {
    const corpo = paraObjeto(entrada);
    const dados: { nome?: string; cpf?: string; senhaHash?: string } = {};

    if (corpo.nome !== undefined) {
      dados.nome = textoObrigatorio(corpo.nome, "nome");
    }
    if (corpo.cpf !== undefined) {
      dados.cpf = normalizarCpf(corpo.cpf);
    }
    if (corpo.senha !== undefined) {
      dados.senhaHash = await hash(validarSenha(corpo.senha), 12);
    }
    if (Object.keys(dados).length === 0) {
      throw criarErroHttp(400, "Informe nome, cpf ou senha para atualizar.");
    }

    await this.buscarPorId(id);
    try {
      return await this.pacientes.atualizar(id, dados);
    } catch (erro) {
      if (
        erro instanceof Prisma.PrismaClientKnownRequestError &&
        erro.code === "P2002"
      ) {
        throw criarErroHttp(409, "Já existe um paciente cadastrado com este CPF.");
      }
      throw erro;
    }
  }

  async excluir(id: number) {
    await this.buscarPorId(id);
    await this.pacientes.excluir(id);
  }
}
