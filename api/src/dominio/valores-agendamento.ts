export const StatusAgendamento = {
  AGENDADA: "AGENDADA",
  CANCELADA: "CANCELADA",
  CONCLUIDA: "CONCLUIDA",
} as const;

export type StatusAgendamento =
  (typeof StatusAgendamento)[keyof typeof StatusAgendamento];

export const DiaSemana = {
  DOMINGO: "DOMINGO",
  SEGUNDA: "SEGUNDA",
  TERCA: "TERCA",
  QUARTA: "QUARTA",
  QUINTA: "QUINTA",
  SEXTA: "SEXTA",
  SABADO: "SABADO",
} as const;
