import type { PrismaClient } from "../generated/prisma/client.js";

export class RepositorioPaciente {
  constructor(private readonly banco: PrismaClient) {}

  criar(dados: { nome: string; cpf: string; senhaHash: string }) {
    return this.banco.paciente.create({
      data: dados,
      select: { id: true, nome: true, cpf: true, criadoEm: true, atualizadoEm: true },
    });
  }

  listar() {
    return this.banco.paciente.findMany({
      select: { id: true, nome: true, cpf: true, criadoEm: true, atualizadoEm: true },
      orderBy: { nome: "asc" },
    });
  }

  buscarPorId(id: number) {
    return this.banco.paciente.findUnique({
      where: { id },
      select: { id: true, nome: true, cpf: true, criadoEm: true, atualizadoEm: true },
    });
  }

  buscarParaLogin(cpf: string) {
    return this.banco.paciente.findUnique({
      where: { cpf },
      select: { id: true, nome: true, cpf: true, senhaHash: true },
    });
  }

  atualizar(
    id: number,
    dados: { nome?: string; cpf?: string; senhaHash?: string },
  ) {
    return this.banco.paciente.update({
      where: { id },
      data: dados,
      select: { id: true, nome: true, cpf: true, criadoEm: true, atualizadoEm: true },
    });
  }

  excluir(id: number) {
    return this.banco.paciente.delete({ where: { id } });
  }
}
