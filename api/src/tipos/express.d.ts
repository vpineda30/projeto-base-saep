declare global {
  namespace Express {
    interface Request {
      autenticacao?: {
        pacienteId: number;
      };
    }
  }
}

export {};
