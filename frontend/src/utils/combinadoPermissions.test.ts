import { describe, expect, it } from "vitest";
import type { Combinado, UsuarioResumo } from "../types/combinado";
import {
  estadoFinal,
  podeCancelarCombinado,
  podeConcluirCombinado,
  podeEditarCombinado,
  podeGerirConvitePendente,
  podeResponderConvite,
} from "./combinadoPermissions";

const criador: UsuarioResumo = { id: 1, nome: "Carlos", email: "carlos@test.com" };
const convidado: UsuarioResumo = { id: 2, nome: "Ana", email: "ana@test.com" };

function combinado(
  status: Combinado["status"],
  convite: "PENDENTE" | "ACEITO" | "RECUSADO" = "PENDENTE",
): Combinado {
  return {
    id: 10,
    titulo: "Acordo",
    criadorNome: "Carlos",
    criadorEmail: "carlos@test.com",
    participanteNome: "Ana",
    status,
    extras: {
      participantes: [
        { nome: "Carlos", email: "carlos@test.com", conviteStatus: "ACEITO" },
        { nome: "Ana", email: "ana@test.com", conviteStatus: convite },
      ],
    },
  };
}

describe("permissões por papel e máquina de estados", () => {
  it("libera aceite e recusa só para convidado pendente", () => {
    expect(podeResponderConvite(combinado("AGUARDANDO_CONFIRMACAO"), convidado)).toBe(true);
    expect(podeResponderConvite(combinado("AGUARDANDO_CONFIRMACAO"), criador)).toBe(false);
    expect(podeResponderConvite(combinado("AGUARDANDO_CONFIRMACAO", "ACEITO"), convidado)).toBe(false);
    expect(podeResponderConvite(combinado("CONCLUIDO"), convidado)).toBe(false);
  });

  it("exibe concluir para o criador e para participante aceito enquanto ativo", () => {
    expect(podeConcluirCombinado(combinado("ATIVO", "ACEITO"), criador)).toBe(true);
    expect(podeConcluirCombinado(combinado("ATIVO", "ACEITO"), convidado)).toBe(true);
    expect(podeConcluirCombinado(combinado("ATIVO", "PENDENTE"), convidado)).toBe(false);
    expect(podeConcluirCombinado(combinado("CONCLUIDO", "ACEITO"), criador)).toBe(false);
    expect(podeConcluirCombinado(combinado("CANCELADO", "ACEITO"), convidado)).toBe(false);
  });

  it("bloqueia edição e cancelamento nos estados finais", () => {
    expect(estadoFinal("CONCLUIDO")).toBe(true);
    expect(estadoFinal("CANCELADO")).toBe(true);
    expect(estadoFinal("ATIVO")).toBe(false);
    expect(podeEditarCombinado(combinado("RASCUNHO"), criador)).toBe(true);
    expect(podeEditarCombinado(combinado("AGUARDANDO_CONFIRMACAO"), criador)).toBe(true);
    expect(podeEditarCombinado(combinado("ATIVO"), criador)).toBe(false);
    expect(podeEditarCombinado(combinado("CONCLUIDO"), criador)).toBe(false);
    expect(podeEditarCombinado(combinado("RASCUNHO"), convidado)).toBe(false);
    expect(podeCancelarCombinado(combinado("ATIVO"), criador)).toBe(true);
    expect(podeCancelarCombinado(combinado("CANCELADO"), criador)).toBe(false);
    expect(podeCancelarCombinado(combinado("ATIVO"), convidado)).toBe(false);
  });

  it("restringe reenvio e cancelamento de convite ao criador com convite pendente", () => {
    expect(podeGerirConvitePendente(true, "PENDENTE", "AGUARDANDO_CONFIRMACAO")).toBe(true);
    expect(podeGerirConvitePendente(true, "ACEITO", "AGUARDANDO_CONFIRMACAO")).toBe(false);
    expect(podeGerirConvitePendente(false, "PENDENTE", "AGUARDANDO_CONFIRMACAO")).toBe(false);
    expect(podeGerirConvitePendente(true, "PENDENTE", "CONCLUIDO")).toBe(false);
  });
});
