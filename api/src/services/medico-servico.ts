import criarErroHttp from "http-errors";
import type { Prisma } from "../generated/prisma/client.js";
import { DiaSemana } from "../dominio/valores-agendamento.js";
import { RepositorioMedico } from "../repositories/medico-repositorio.js";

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

const diasDaSemana = [
  DiaSemana.DOMINGO,
  DiaSemana.SEGUNDA,
  DiaSemana.TERCA,
  DiaSemana.QUARTA,
  DiaSemana.QUINTA,
  DiaSemana.SEXTA,
  DiaSemana.SABADO,
];

type HorarioEntrada = {
  diaSemana: number;
  inicio: string;
  fim: string;
};

export class ServicoMedico {
  constructor(private readonly medicos: RepositorioMedico) {}

  private validarHorarios(valor: unknown) {
    if (!Array.isArray(valor) || valor.length === 0) {
      throw criarErroHttp(400, "Informe ao menos um horário de atendimento.");
    }

    const horarios: HorarioEntrada[] = valor.map((item) => {
      const intervalo = paraObjeto(item);
      if (
        typeof intervalo.diaSemana !== "number" ||
        !Number.isInteger(intervalo.diaSemana) ||
        intervalo.diaSemana < 0 ||
        intervalo.diaSemana > 6
      ) {
        throw criarErroHttp(
          400,
          "diaSemana deve ser um número entre 0 (domingo) e 6 (sábado).",
        );
      }
      const inicio = textoObrigatorio(intervalo.inicio, "inicio", 5);
      const fim = textoObrigatorio(intervalo.fim, "fim", 5);
      const formatoHora = /^(?:[01]\d|2[0-3]):(?:00|30)$/;
      if (!formatoHora.test(inicio) || !formatoHora.test(fim) || inicio >= fim) {
        throw criarErroHttp(
          400,
          "Informe intervalos válidos de 30 minutos no formato HH:mm.",
        );
      }
      return { diaSemana: intervalo.diaSemana, inicio, fim };
    });

    horarios.sort(
      (a, b) => a.diaSemana - b.diaSemana || a.inicio.localeCompare(b.inicio),
    );
    for (let indice = 1; indice < horarios.length; indice += 1) {
      const anterior = horarios[indice - 1];
      const atual = horarios[indice];
      if (anterior.diaSemana === atual.diaSemana && atual.inicio < anterior.fim) {
        throw criarErroHttp(400, "Os horários do médico não podem se sobrepor.");
      }
    }

    return horarios.map((horario) => ({
      diaSemana: diasDaSemana[horario.diaSemana],
      horaInicio: horario.inicio,
      horaFim: horario.fim,
    }));
  }

  criar(entrada: unknown) {
    const corpo = paraObjeto(entrada);
    return this.medicos.criar({
      nome: textoObrigatorio(corpo.nome, "nome"),
      especialidade: textoObrigatorio(corpo.especialidade, "especialidade"),
      horarios: this.validarHorarios(corpo.agenda),
    });
  }

  listar() {
    return this.medicos.listar();
  }

  async buscarPorId(id: number) {
    const medico = await this.medicos.buscarPorId(id);
    if (!medico) {
      throw criarErroHttp(404, "Médico não encontrado.");
    }
    return medico;
  }

  async atualizar(id: number, entrada: unknown) {
    const corpo = paraObjeto(entrada);
    const dados: {
      nome?: string;
      especialidade?: string;
      horarios?: Prisma.HorarioAtendimentoCreateManyMedicoInput[];
    } = {};

    if (corpo.nome !== undefined) {
      dados.nome = textoObrigatorio(corpo.nome, "nome");
    }
    if (corpo.especialidade !== undefined) {
      dados.especialidade = textoObrigatorio(corpo.especialidade, "especialidade");
    }
    if (corpo.agenda !== undefined) {
      dados.horarios = this.validarHorarios(corpo.agenda);
    }
    if (Object.keys(dados).length === 0) {
      throw criarErroHttp(400, "Informe ao menos um campo para atualizar.");
    }

    await this.buscarPorId(id);
    return this.medicos.atualizar(id, dados);
  }

  async excluir(id: number) {
    await this.buscarPorId(id);
    await this.medicos.excluir(id);
  }

  async buscarHorariosDisponiveis(medicoId: number, valorData: unknown) {
    const textoData = this.validarData(valorData);
    const data = new Date(`${textoData}T00:00:00.000Z`);
    const medico = await this.buscarPorId(medicoId);
    const diaSemana = diasDaSemana[data.getUTCDay()];
    const horarios = medico.horarios.filter(
      (horario) => horario.diaSemana === diaSemana,
    );
    const proximaData = new Date(data);
    proximaData.setUTCDate(proximaData.getUTCDate() + 1);
    const agendamentos = await this.medicos.buscarAgendamentosAtivosNaData(
      medicoId,
      data,
      proximaData,
    );
    const horariosOcupados = new Set(
      agendamentos.map((agendamento) => agendamento.inicioEm.getTime()),
    );
    const agora = Date.now();
    const horariosDisponiveis: string[] = [];

    for (const horario of horarios) {
      const [horaInicio, minutoInicio] = horario.horaInicio.split(":").map(Number);
      const [horaFim, minutoFim] = horario.horaFim.split(":").map(Number);
      const fimEmMinutos = horaFim * 60 + minutoFim;

      for (
        let minutos = horaInicio * 60 + minutoInicio;
        minutos + 30 <= fimEmMinutos;
        minutos += 30
      ) {
        const horarioAtual = new Date(data);
        horarioAtual.setUTCMinutes(minutos);
        if (
          horarioAtual.getTime() > agora &&
          !horariosOcupados.has(horarioAtual.getTime())
        ) {
          horariosDisponiveis.push(horarioAtual.toISOString());
        }
      }
    }

    return {
      medicoId,
      data: textoData,
      fusoHorario: "UTC",
      horarios: horariosDisponiveis,
    };
  }

  private validarData(valor: unknown): string {
    if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
      throw criarErroHttp(400, "Informe a data no formato AAAA-MM-DD.");
    }
    const data = new Date(`${valor}T00:00:00.000Z`);
    if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== valor) {
      throw criarErroHttp(400, "Data inválida.");
    }
    return valor;
  }
}
