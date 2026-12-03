import criarErroHttp from "http-errors";

export function obterSegredoJwt(): string {
  const segredo = process.env.AUTH_JWT_SECRET;
  if (!segredo || segredo.length < 32) {
    throw new Error("AUTH_JWT_SECRET deve ter pelo menos 32 caracteres.");
  }
  return segredo;
}

export function erroNaoAutorizado(mensagem = "Autenticação necessária.") {
  return criarErroHttp(401, mensagem);
}
