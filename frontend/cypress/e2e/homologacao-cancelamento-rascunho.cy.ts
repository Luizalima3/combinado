/// <reference types="cypress" />

function preparar(status: "RASCUNHO" | "AGUARDANDO_CONFIRMACAO") {
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const senha = "senha123";
  const email = `homolog.criador.${suffix}@combinado.app`;
  let usuario: { id: number; nome: string; email: string; perfil: string };
  let token: string;
  return cy.request("POST", "/api/usuarios", { nome: "Homolog Criador", email, senha, confirmacaoSenha: senha })
    .then(({ body }) => { usuario = body; return cy.request("POST", "/api/auth/login", { email, senha }); })
    .then(({ body }) => {
      token = body.token;
      return cy.request("POST", "/api/usuarios", { nome: "Homolog Destinatario", email: `homolog.destino.${suffix}@combinado.app`, senha, confirmacaoSenha: senha });
    }).then(({ body }) => cy.request({
      method: "POST", url: "/api/combinados", headers: { Authorization: `Bearer ${token}` },
      body: { titulo: `Homolog ${status} ${suffix}`, descricao: "Teste integrado", categoria: "OUTRO", dataPrazo: "2027-12-31", status,
        participantesIds: status === "RASCUNHO" ? [] : [body.id] },
    })).then(({ body }) => ({ usuario, token, combinado: body }));
}

function visitar(path: string, token: string, usuario: object) {
  cy.visit(path, { onBeforeLoad(win) {
    win.localStorage.setItem("combinado.jwt", token);
    win.localStorage.setItem("combinado.authUser", JSON.stringify(usuario));
  } });
}

describe("Homologação real de cancelamento e exclusão", () => {
  it("cancela pela interface, persiste o motivo e consulta histórico com filtros no PostgreSQL", () => {
    preparar("AGUARDANDO_CONFIRMACAO").then(({ token, usuario, combinado }) => {
      visitar(`/combinados/${combinado.id}`, token, usuario);
      cy.contains("button", "Cancelar combinado").click();
      cy.get('textarea[aria-label="Motivo do cancelamento (opcional)"]').type("Cancelamento de homologação");
      cy.contains("button", "Confirmar cancelamento").click();
      cy.contains("Combinado cancelado.").should("be.visible");
      cy.contains("Cancelado").should("be.visible");
      cy.request({ url: `/api/combinados/${combinado.id}/historico`, headers: { Authorization: `Bearer ${token}` },
        qs: { autorId: usuario.id, tipo: "ALTERACAO_STATUS", dataInicio: "2020-01-01", dataFim: "2027-12-31" },
      }).then(({ body }) => {
        expect(body).to.have.length(1);
        expect(body[0].motivo).to.equal("Cancelamento de homologação");
        expect(body[0].autorId).to.equal(usuario.id);
      });
    });
  });

  it("exclui rascunho com responsabilidades após confirmação e preserva a conta do responsável", () => {
    preparar("RASCUNHO").then(({ token, usuario, combinado }) => {
      cy.request({ method: "POST", url: `/api/combinados/${combinado.id}/responsabilidades`,
        headers: { Authorization: `Bearer ${token}` }, body: { descricao: "Responsabilidade de homologação", responsaveisIds: [usuario.id] } });
      visitar("/", token, usuario);
      cy.contains("article", combinado.titulo).contains("button", "Excluir rascunho").click();
      cy.contains("button", "Confirmar exclusão").click();
      cy.contains("Rascunho excluído com sucesso.").should("be.visible");
      cy.contains("article", combinado.titulo).should("not.exist");
      cy.request({ url: "/api/combinados/meus-rascunhos", headers: { Authorization: `Bearer ${token}` } })
        .then(({ body }) => expect(body.some((item: { id: number }) => item.id === combinado.id)).to.equal(false));
      cy.request({ url: `/api/usuarios/${usuario.id}`, headers: { Authorization: `Bearer ${token}` } }).its("status").should("eq", 200);
    });
  });
});