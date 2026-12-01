import { describe, expect, it } from "vitest";
import { validarConviteEmLote } from "./inviteBatch";

describe("validarConviteEmLote", () => {
  it("recusa lista vazia", () => {
    expect(validarConviteEmLote([])).toEqual({
      ok: false,
      mensagem: "Adicione pelo menos um participante antes de convidar.",
    });
    expect(validarConviteEmLote([undefined, null])).toMatchObject({ ok: false });
  });

  it("informa o total de participantes que serão convidados", () => {
    expect(validarConviteEmLote([2, undefined, 5])).toEqual({
      ok: true,
      total: 2,
      ids: [2, 5],
    });
  });
});
