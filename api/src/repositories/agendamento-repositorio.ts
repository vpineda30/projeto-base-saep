import type {
  PrismaClient,
} from "../generated/prisma/client.js";
import type { StatusAgendamento } from "../dominio/valores-agendamento.js";

export class RepositorioAgendamento {
  constructor(private readonly banco: PrismaClient) {}

  criar(dados: { pacienteId: number; medicoId: number; inicioEm: Date }) {
    return this.banco.agendamento.create({ data: dados });
  }

  listar(filtros: {
    pacienteId?: number;
    medicoId?: number;
    status?: StatusAgendamento;
  }) {
    return this.banco.agendamento.findMany({
      where: filtros,
      include: {
        paciente: { select: { id: true, nome: true, cpf: true } },
        medico: { select: { id: true, nome: true, especialidade: true } },
      },
      orderBy: { inicioEm: "desc" },
    });
  }

  buscarHistoricoPaciente(pacienteId: number) {
    return this.banco.agendamento.findMany({
      where: { pacienteId },
      include: {
        medico: { select: { id: true, nome: true, especialidade: true } },
      },
      orderBy: { inicioEm: "desc" },
    });
  }

  buscarPorId(id: number) {
    return this.banco.agendamento.findUnique({
      where: { id },
      include: {
        paciente: { select: { id: true, nome: true, cpf: true } },
        medico: { select: { id: true, nome: true, especialidade: true } },
      },
    });
  }

  atualizarAgendado(id: number, inicioEm: Date) {
    return this.banco.$transaction(async (transacao) => {
      const resultado = await transacao.agendamento.updateMany({
        where: { id, status: "AGENDADA" },
        data: { inicioEm },
      });
      if (resultado.count === 0) {
        return null;
      }
      return transacao.agendamento.findUnique({
        where: { id },
        include: {
          paciente: { select: { id: true, nome: true, cpf: true } },
          medico: { select: { id: true, nome: true, especialidade: true } },
        },
      });
    });
  }

  atualizarStatus(id: number, status: StatusAgendamento, ate?: Date) {
    return this.banco.$transaction(async (transacao) => {
      const resultado = await transacao.agendamento.updateMany({
        where: {
          id,
          status: "AGENDADA",
          ...(ate ? { inicioEm: { lte: ate } } : {}),
        },
        data: { status },
      });
      if (resultado.count === 0) {
        return null;
      }
      return transacao.agendamento.findUnique({
        where: { id },
        include: {
          paciente: { select: { id: true, nome: true, cpf: true } },
          medico: { select: { id: true, nome: true, especialidade: true } },
        },
      });
    });
  }
}
