import type { Prisma, PrismaClient } from "../generated/prisma/client.js";

export class RepositorioMedico {
  constructor(private readonly banco: PrismaClient) {}

  criar(dados: {
    nome: string;
    especialidade: string;
    horarios: Prisma.HorarioAtendimentoCreateManyMedicoInput[];
  }) {
    return this.banco.medico.create({
      data: {
        nome: dados.nome,
        especialidade: dados.especialidade,
        horarios: { createMany: { data: dados.horarios } },
      },
      include: { horarios: true },
    });
  }

  listar() {
    return this.banco.medico.findMany({
      include: { horarios: true },
      orderBy: { nome: "asc" },
    });
  }

  buscarPorId(id: number) {
    return this.banco.medico.findUnique({
      where: { id },
      include: { horarios: true },
    });
  }

  buscarAgendamentosAtivosNaData(medicoId: number, data: Date, proximaData: Date) {
    return this.banco.agendamento.findMany({
      where: {
        medicoId,
        status: "AGENDADA",
        inicioEm: { gte: data, lt: proximaData },
      },
      select: { inicioEm: true },
    });
  }

  atualizar(
    id: number,
    dados: {
      nome?: string;
      especialidade?: string;
      horarios?: Prisma.HorarioAtendimentoCreateManyMedicoInput[];
    },
  ) {
    const { horarios, ...dadosMedico } = dados;
    return this.banco.$transaction(async (transacao) => {
      if (horarios !== undefined) {
        await transacao.horarioAtendimento.deleteMany({ where: { medicoId: id } });
        await transacao.horarioAtendimento.createMany({
          data: horarios.map((horario) => ({ ...horario, medicoId: id })),
        });
      }

      return transacao.medico.update({
        where: { id },
        data: dadosMedico,
        include: { horarios: true },
      });
    });
  }

  excluir(id: number) {
    return this.banco.medico.delete({ where: { id } });
  }
}
