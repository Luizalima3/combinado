import type { CategoriaCombinado, Combinado, StatusCombinado, UsuarioResumo } from "../types/combinado";
import { conviteStatusForUser } from "./combinadoMapper";

export const TAMANHO_PAGINA = 6;

export type StatusFiltro = "" | "PENDENTES" | "ACEITOS" | "RECUSADOS" | "CONCLUIDOS";

export type OrdenacaoLista =
  | "criadoEm,desc"
  | "criadoEm,asc"
  | "dataPrazo,asc"
  | "dataPrazo,desc"
  | "status,asc";

export interface FiltroCombinados {
  titulo: string;
  categoria: CategoriaCombinado | "";
  status: StatusFiltro;
  dataInicio: string;
  dataFim: string;
  ordenacao: OrdenacaoLista;
}

export const FILTRO_PADRAO: FiltroCombinados = {
  titulo: "",
  categoria: "",
  status: "",
  dataInicio: "",
  dataFim: "",
  ordenacao: "criadoEm,desc",
};

const ORDEM_STATUS: StatusCombinado[] = [
  "RASCUNHO",
  "AGUARDANDO_CONFIRMACAO",
  "ATIVO",
  "CONCLUIDO",
  "CANCELADO",
];

export function filtrosAtivos(filtro: FiltroCombinados) {
  return Boolean(
    filtro.titulo.trim() ||
      filtro.categoria ||
      filtro.status ||
      filtro.dataInicio ||
      filtro.dataFim,
  );
}

export function filtrarCombinados(
  itens: Combinado[],
  filtro: FiltroCombinados,
  modo: "criados" | "recebidos",
  usuario: UsuarioResumo,
) {
  const titulo = filtro.titulo.trim().toLocaleLowerCase();
  return itens.filter((item) => {
    if (titulo && !item.titulo.toLocaleLowerCase().includes(titulo)) return false;
    if (filtro.categoria && item.categoria !== filtro.categoria) return false;
    if (filtro.dataInicio) {
      const criado = (item.criadoEm ?? "").slice(0, 10);
      if (!criado || criado < filtro.dataInicio) return false;
    }
    if (filtro.dataFim && (!item.dataPrazo || item.dataPrazo > filtro.dataFim)) return false;
    if (!filtro.status) return true;
    if (filtro.status === "CONCLUIDOS") return item.status === "CONCLUIDO";
    if (modo === "recebidos") {
      const convite = conviteStatusForUser(item, usuario);
      if (filtro.status === "PENDENTES") return convite === "PENDENTE";
      if (filtro.status === "ACEITOS") return convite === "ACEITO";
      return convite === "RECUSADO";
    }
    if (filtro.status === "PENDENTES") return item.status === "AGUARDANDO_CONFIRMACAO";
    if (filtro.status === "ACEITOS") return item.status === "ATIVO";
    return (
      item.status === "CANCELADO" ||
      item.extras.participantes.some((participante) => participante.conviteStatus === "RECUSADO")
    );
  });
}

export function ordenarCombinados(itens: Combinado[], ordenacao: OrdenacaoLista) {
  const [campo, direcao] = ordenacao.split(",") as [string, "asc" | "desc"];
  const fator = direcao === "asc" ? 1 : -1;
  return [...itens].sort((primeiro, segundo) => {
    let comparacao = 0;
    if (campo === "status") {
      comparacao = ORDEM_STATUS.indexOf(primeiro.status) - ORDEM_STATUS.indexOf(segundo.status);
    } else if (campo === "dataPrazo") {
      comparacao = (primeiro.dataPrazo ?? "9999-12-31").localeCompare(segundo.dataPrazo ?? "9999-12-31");
    } else {
      comparacao = (primeiro.criadoEm ?? "").localeCompare(segundo.criadoEm ?? "");
    }
    return comparacao * fator || segundo.id - primeiro.id;
  });
}

export function paginar<T>(itens: T[], pagina: number, tamanho = TAMANHO_PAGINA) {
  const totalPaginas = Math.max(1, Math.ceil(itens.length / tamanho));
  const atual = Math.min(Math.max(1, pagina), totalPaginas);
  const inicio = (atual - 1) * tamanho;
  return {
    itens: itens.slice(inicio, inicio + tamanho),
    pagina: atual,
    totalPaginas,
    total: itens.length,
  };
}
