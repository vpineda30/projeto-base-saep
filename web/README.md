# Interface web da clínica

Interface estática em HTML, CSS e JavaScript, sem dependências de frontend. Ela consome as rotas da API, incluindo cadastro/login, pacientes, médicos, horários disponíveis e agendamentos.

## Executar localmente

1. Inicie a API conforme as instruções em `../api/README.md`.
2. Sirva esta pasta por HTTP, por exemplo, com a extensão Live Server do VS Code na porta 5500 ou com `python -m http.server 5500` dentro de `web`.
3. Abra `http://localhost:5500`. O endereço da API pode ser alterado no formulário de acesso.

Não abra `index.html` diretamente como arquivo: o navegador bloqueia as chamadas entre a página local e a API. Para outra origem de desenvolvimento, defina `WEB_ORIGIN` no ambiente da API.
