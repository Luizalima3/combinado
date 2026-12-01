import { describe, expect, it } from "vitest";
import type { Combinado, UsuarioResumo } from "../types/combinado";
import {
  FILTRO_PADRAO,
  filtrarCombinados,
  filtrosAtivos,
  ordenarCombinados,
  paginar,
} from "./combinadoQuery";

const usuario: UsuarioResumo = { id: 2, nome: "Ana", email: "ana@test.com" };

function combinado(parcial: Partial<Combinado> & Pick<Combinado, "id" | "titulo" | "status">): Combinado {
  return {
    criadorNome: "Carlos",
    participanteNome: "Ana",
    extras: { participantes: [] },
    ...parcial,
  };
}

describe("filtrarCombinados", () => {
  const itens = [
    combinado({
      id: 1,
      titulo: "Churrasco",
      status: "AGUARDANDO_CONFIRMACAO",
      categoria: "DIVISAO_DESPESA",
      criadoEm: "2026-03-01T10:00:00",
      dataPrazo: "2026-03-20",
      extras: {
        participantes: [{ nome: "Ana", email: "ana@test.com", conviteStatus: "PENDENTE" }],
      },
    }),
    combinado({
      id: 2,
      titulo: "Carona",
      status: "ATIVO",
      categoria: "PRESTACAO_SERVICO",
      criadoEm: "2026-04-01T10:00:00",
      dataPrazo: "2026-04-10",
      extras: {
        participantes: [{ nome: "Ana", email: "ana@test.com", conviteStatus: "ACEITO" }],
      },
    }),
    combinado({
      id: 3,
      titulo: "Mudança",
      status: "CONCLUIDO",
      categoria: "DIVISAO_DESPESA",
      criadoEm: "2026-02-01T10:00:00",
      dataPrazo: "2026-02-15",
      extras: {
        participantes: [{ nome: "Ana", email: "ana@test.com", conviteStatus: "RECUSADO" }],
      },
    }),
  ];

  it("combina título, categoria, status e período", () => {
    const filtrados = filtrarCombinados(
      itens,
      {
        ...FILTRO_PADRAO,
        titulo: "chu",
        categoria: "DIVISAO_DESPESA",
        status: "PENDENTES",
        dataInicio: "2026-03-01",
        dataFim: "2026-03-31",
      },
      "criados",
      usuario,
    );
    expect(filtrados.map((item) => item.id)).toEqual([1]);
  });

  it("filtra convites recebidos pelo status do convite", () => {
    expect(
      filtrarCombinados(itens, { ...FILTRO_PADRAO, status: "ACEITOS" }, "recebidos", usuario).map(
        (item) => item.id,
      ),
    ).toEqual([2]);
    expect(
      filtrarCombinados(itens, { ...FILTRO_PADRAO, status: "CONCLUIDOS" }, "recebidos", usuario).map(
        (item) => item.id,
      ),
    ).toEqual([3]);
  });

  it("reconhece filtros ativos e o estado padrão", () => {
    expect(filtrosAtivos(FILTRO_PADRAO)).toBe(false);
    expect(filtrosAtivos({ ...FILTRO_PADRAO, titulo: "  " })).toBe(false);
    expect(filtrosAtivos({ ...FILTRO_PADRAO, status: "RECUSADOS" })).toBe(true);
  });
});

describe("ordenarCombinados e paginar", () => {
  const itens = [
    combinado({ id: 1, titulo: "A", status: "ATIVO", criadoEm: "2026-01-02", dataPrazo: "2026-05-01" }),
    combinado({ id: 2, titulo: "B", status: "RASCUNHO", criadoEm: "2026-03-02", dataPrazo: "2026-01-01" }),
    combinado({ id: 3, titulo: "C", status: "CONCLUIDO", criadoEm: "2026-02-02", dataPrazo: "2026-03-01" }),
  ];

  it("ordena por criação, prazo e status", () => {
    expect(ordenarCombinados(itens, "criadoEm,desc").map((item) => item.id)).toEqual([2, 3, 1]);
    expect(ordenarCombinados(itens, "dataPrazo,asc").map((item) => item.id)).toEqual([2, 3, 1]);
    expect(ordenarCombinados(itens, "status,asc").map((item) => item.id)).toEqual([2, 1, 3]);
  });

  it("pagina sem alterar itens fora da página corrente", () => {
    const pagina = paginar(itens, 2, 2);
    expect(pagina.totalPaginas).toBe(2);
    expect(pagina.itens.map((item) => item.id)).toEqual([3]);
    expect(paginar(itens, 9, 2).pagina).toBe(2);
    expect(paginar([], 1, 2)).toMatchObject({ pagina: 1, totalPaginas: 1, total: 0 });
  });
});
