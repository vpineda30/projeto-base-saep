import { Prisma } from "../generated/prisma/client.js";
import criarErroHttp from "http-errors";
import {
  DiaSemana,
  StatusAgendamento,
  type StatusAgendamento as TipoStatusAgendamento,
} from "../dominio/valores-agendamento.js";
import { RepositorioAgendamento } from "../repositories/agendamento-repositorio.js";
import { RepositorioMedico } from "../repositories/medico-repositorio.js";
import { RepositorioPaciente } from "../repositories/paciente-repositorio.js";

function paraObjeto(valor: unknown): Record<string, unknown> {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
    throw criarErroHttp(400, "O corpo da requisição deve ser um objeto JSON.");
  }
  return valor as Record<string, unknown>;
}

function validarId(valor: unknown): number {
  if (
    (typeof valor !== "string" && typeof valor !== "number") ||
    !/^[1-9]\d*$/.test(String(valor))
  ) {
    throw criarErroHttp(400, "Identificador inválido.");
  }
  const id = Number(valor);
  if (!Number.isSafeInteger(id)) {
    throw criarErroHttp(400, "Identificador inválido.");
  }
  return id;
}

const diasDaSemana = [
  DiaSemana.DOMINGO,
  DiaSemana.SEGUNDA,
  DiaSemana.TERCA,
  DiaSemana.QUARTA,
  DiaSemana.QUINTA,
  DiaSemana.SEXTA,
  DiaSemana.SABADO,
];

export class ServicoAgendamento {
  constructor(
    private readonly agendamentos: RepositorioAgendamento,
    private readonly pacientes: RepositorioPaciente,
    private readonly medicos: RepositorioMedico,
  ) {}

  private validarDataHora(valor: unknown): Date {
    const formatoIso =
      /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
    if (typeof valor !== "string" || !formatoIso.test(valor)) {
      throw criarErroHttp(400, "inicioEm deve ser uma data ISO 8601 com fuso horário.");
    }

    const parteData = valor.slice(0, 10);
    const dataCalendario = new Date(`${parteData}T00:00:00.000Z`);
    const inicioEm = new Date(valor);
    if (
      Number.isNaN(inicioEm.getTime()) ||
      dataCalendario.toISOString().slice(0, 10) !== parteData
    ) {
      throw criarErroHttp(400, "Data do agendamento inválida.");
    }
    if (inicioEm.getTime() <= Date.now()) {
      throw criarErroHttp(400, "Não é permitido agendar consultas no passado.");
    }
    if (
      inicioEm.getUTCSeconds() !== 0 ||
      inicioEm.getUTCMilliseconds() !== 0 ||
      inicioEm.getUTCMinutes() % 30 !== 0
    ) {
      throw criarErroHttp(400, "O agendamento deve começar em intervalos de 30 minutos.");
    }
    return inicioEm;
  }

  private async validarHorarioDoMedico(medicoId: number, inicioEm: Date) {
    const medico = await this.medicos.buscarPorId(medicoId);
    if (!medico) {
      throw criarErroHttp(404, "Médico não encontrado.");
    }

    const diaSemana = diasDaSemana[inicioEm.getUTCDay()];
    const hora = `${String(inicioEm.getUTCHours()).padStart(2, "0")}:${String(
      inicioEm.getUTCMinutes(),
    ).padStart(2, "0")}`;
    const fimDoAgendamento =
      inicioEm.getUTCHours() * 60 + inicioEm.getUTCMinutes() + 30;
    const dentroDoHorario = medico.horarios.some((horario) => {
      if (horario.diaSemana !== diaSemana) {
        return false;
      }
      const [horaFim, minutoFim] = horario.horaFim.split(":").map(Number);
      return (
        hora >= horario.horaInicio &&
        fimDoAgendamento <= horaFim * 60 + minutoFim
      );
    });

    if (!dentroDoHorario) {
      throw criarErroHttp(400, "O horário está fora da agenda de atendimento do médico.");
    }
  }

  private lancarSeHorarioOcupado(erro: unknown): never {
    if (
      erro instanceof Prisma.PrismaClientKnownRequestError &&
      erro.code === "P2002"
    ) {
      throw criarErroHttp(409, "Esse horário já está reservado para o médico.");
    }
    throw erro;
  }

  async criar(entrada: unknown) {
    const corpo = paraObjeto(entrada);
    const pacienteId = validarId(corpo.pacienteId);
    const medicoId = validarId(corpo.medicoId);
    const inicioEm = this.validarDataHora(corpo.inicioEm);
    const paciente = await this.pacientes.buscarPorId(pacienteId);
    if (!paciente) {
      throw criarErroHttp(404, "Paciente não encontrado.");
    }
    await this.validarHorarioDoMedico(medicoId, inicioEm);
    try {
      return await this.agendamentos.criar({ pacienteId, medicoId, inicioEm });
    } catch (erro) {
      this.lancarSeHorarioOcupado(erro);
    }
  }

  listar(filtros: {
    pacienteId?: unknown;
    medicoId?: unknown;
    status?: unknown;
  }) {
    const filtrosValidados: {
      pacienteId?: number;
      medicoId?: number;
      status?: TipoStatusAgendamento;
    } = {};
    if (filtros.pacienteId !== undefined) {
      filtrosValidados.pacienteId = validarId(filtros.pacienteId);
    }
    if (filtros.medicoId !== undefined) {
      filtrosValidados.medicoId = validarId(filtros.medicoId);
    }
    if (filtros.status !== undefined) {
      if (
        typeof filtros.status !== "string" ||
        !Object.values(StatusAgendamento).includes(
          filtros.status as TipoStatusAgendamento,
        )
      ) {
        throw criarErroHttp(400, "Status inválido.");
      }
      filtrosValidados.status = filtros.status as TipoStatusAgendamento;
    }
    return this.agendamentos.listar(filtrosValidados);
  }

  async buscarPorId(id: number) {
    const agendamento = await this.agendamentos.buscarPorId(id);
    if (!agendamento) {
      throw criarErroHttp(404, "Agendamento não encontrado.");
    }
    return agendamento;
  }

  async buscarHistoricoPaciente(pacienteId: number) {
    const paciente = await this.pacientes.buscarPorId(pacienteId);
    if (!paciente) {
      throw criarErroHttp(404, "Paciente não encontrado.");
    }
    return this.agendamentos.buscarHistoricoPaciente(pacienteId);
  }

  async reagendar(id: number, entrada: unknown) {
    const corpo = paraObjeto(entrada);
    const inicioEm = this.validarDataHora(corpo.inicioEm);
    const agendamento = await this.buscarPorId(id);
    if (agendamento.status !== StatusAgendamento.AGENDADA) {
      throw criarErroHttp(409, "Somente consultas agendadas podem ser reagendadas.");
    }
    await this.validarHorarioDoMedico(agendamento.medicoId, inicioEm);

    let atualizado;
    try {
      atualizado = await this.agendamentos.atualizarAgendado(id, inicioEm);
    } catch (erro) {
      this.lancarSeHorarioOcupado(erro);
    }
    if (!atualizado) {
      throw criarErroHttp(409, "O agendamento não está mais ativo.");
    }
    return atualizado;
  }

  async cancelar(id: number) {
    const agendamento = await this.buscarPorId(id);
    if (agendamento.status !== StatusAgendamento.AGENDADA) {
      throw criarErroHttp(409, "Somente consultas agendadas podem ser canceladas.");
    }
    const cancelado = await this.agendamentos.atualizarStatus(
      id,
      StatusAgendamento.CANCELADA,
    );
    if (!cancelado) {
      throw criarErroHttp(409, "O agendamento não está mais ativo.");
    }
    return cancelado;
  }

  async concluir(id: number) {
    const agendamento = await this.buscarPorId(id);
    if (agendamento.inicioEm > new Date()) {
      throw criarErroHttp(400, "Uma consulta futura não pode ser concluída.");
    }
    if (agendamento.status !== StatusAgendamento.AGENDADA) {
      throw criarErroHttp(409, "Somente consultas agendadas podem ser concluídas.");
    }
    const concluido = await this.agendamentos.atualizarStatus(
      id,
      StatusAgendamento.CONCLUIDA,
      new Date(),
    );
    if (!concluido) {
      throw criarErroHttp(409, "O agendamento não está mais ativo.");
    }
    return concluido;
  }
}
