# Homologação integrada — 30/11/2026

Homologação inicial: main 79eee9e com as correções do commit 8e27f46. Antes da publicação, essas correções foram integradas à atualização 9302bf3 da equipe e verificadas novamente.

## Ambiente

- Frontend: Vite em http://127.0.0.1:5173.
- Backend: Spring Boot em http://127.0.0.1:8080.
- PostgreSQL real 15.4, banco isolado combinado_homolog_20261130, sem alteração do banco habitual do usuário.
- Navegador: Cypress 16 / Electron 146, headless.

## Problemas encontrados na main

1. Backend não compilava: declaração duplicada de EMAIL_PATTERN, referência a Pattern sem import e uso de historicoRepository removido em refatoração anterior.
2. Um teste de e-mail também continha declaração duplicada, impedindo testCompile.
3. Frontend não compilava: trechos sobrepostos nos modais do dashboard e cartões de rascunho, função de exclusão sem fechamento e função de data relativa da timeline sem fechamento.
4. Consulta de histórico falhava no PostgreSQL com SQLState 42P18, pois parâmetros opcionais de data eram usados em IS NULL sem tipo inferível. A falha não aparecia em H2 e a resposta de erro acabava interrompendo a sessão na tela de detalhes.
5. Exclusão de rascunho não removia todas as responsabilidades e eventos de convites antes de excluir o combinado.
6. Testes antigos não acompanhavam os contratos atuais: identificação do convite antes do bloqueio, serviço de auditoria centralizado, contexto autenticado, mensagem de autoadição e recusa de convite distinta do cancelamento do combinado.
7. Cypress usava botões antigos de categoria e não aguardava a busca assíncrona de participantes. Buscas genéricas também dependiam da primeira página de usuários acumulados.

## Correções locais

- Eliminadas declarações duplicadas, preservando as validações de e-mail atuais.
- Recompostos handlers e JSX sem alterar as regras de acesso.
- Mantidas as duas funções públicas de formatação de datas, com seus fechamentos corretos.
- Consulta de histórico usa Specification com predicados adicionados somente para filtros presentes, mantendo ordenação por ocorridoEm e ID e carregamento do autor.
- Exclusão de rascunho remove responsabilidades, histórico do combinado e histórico dos convites na mesma transação; não exclui usuários responsáveis.
- Mocks e expectativas foram alinhados aos contratos reais, preservando as verificações de permissões e persistência.
- Seletores Cypress usam a categoria atual e aguardam o participante selecionado; buscas de preparação usam e-mail específico.
- Acrescentados dois cenários integrados para cancelamento com filtros de histórico em PostgreSQL e exclusão de rascunho com responsabilidades.

## Resultados

- Backend: 373 testes de serviços e segurança/endpoints, sem falhas, erros ou testes ignorados.
- Frontend: 47 testes em 14 arquivos, todos aprovados.
- Build de produção do frontend: aprovado.
- Cypress: 9 cenários distintos aprovados após correções e retestes. Na rodada conjunta, 8 passaram e o teste de envio apresentou uma corrida da busca assíncrona. Após aguardar explicitamente o participante selecionado, o teste de envio passou isoladamente.

### Cenários Cypress aprovados

1. Cadastro, logout e login pela interface.
2. Criação de combinado e envio de convite pela interface.
3. Convite visível na conta destinatária e aceite pela interface.
4. Recusa pela interface com motivo.
5. Salvar rascunho e reabrir edição.
6. Ciclo com aceite e conclusão pelo criador.
7. Atualização do status e da timeline após conclusão.
8. Cancelamento pela interface e histórico filtrado por autor, tipo e datas no PostgreSQL.
9. Exclusão confirmada de rascunho com responsabilidade, preservando a conta responsável.

Os testes Cypress não simulam a API: usam o backend local e PostgreSQL reais. Alguns cenários preparam usuários e combinados por HTTP e executam as ações de interesse pela interface.

## Evidências

Logs em C:/Users/junio/.codex/visualizations/2026/10/20/01a15ad0-abf2-7b20-928d-19532dd204e8/auth-tests/sprint3:

- homolog-backend-final-2026-11-30.log
- homolog-frontend-final-tests-2026-11-30.log
- homolog-frontend-final-build-2026-11-30.log
- homolog-cypress-final-2026-11-30.log
- homolog-cypress-envio-final-2026-11-30.log

## Limites

Os problemas descritos referem-se à versão anterior às correções e à integração final. Esta homologação cobre os fluxos listados no ambiente local, não o servidor externo de apresentação. Não garante ausência de defeitos em funcionalidades ou ambientes não exercitados. O status e as horas do OpenProject não foram alterados.
## Verificação final após integração da main 9302bf3

As novas telas e regras da equipe foram preservadas, incluindo filtros, paginação,
edição de responsabilidades e gestão de convites. O descarte de rascunho usa a
interface atual da equipe. A formatação legada de datas foi mantida para compatibilidade.

Resultado da versão integrada:

- 373 testes de backend aprovados, sem erros, falhas ou casos ignorados.
- 59 testes de frontend em 17 arquivos aprovados.
- Build do frontend aprovado.
- Os 9 cenários Cypress passaram juntos em uma única execução de 28 segundos,
  conectados ao PostgreSQL real. Não houve falhas ou casos ignorados.

Evidências adicionais: merge-main-backend-tests.log, merge-main-frontend-tests.log,
merge-main-frontend-build.log e merge-main-cypress.log no diretório de logs acima.

Esta verificação não implica atualização automática de servidor externo ou do OpenProject.