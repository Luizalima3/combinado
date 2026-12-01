import type { Combinado, ConviteStatus, StatusCombinado, UsuarioResumo } from "../types/combinado";
import { conviteStatusForUser, userIsCreator } from "./combinadoMapper";

export function estadoFinal(status: StatusCombinado) {
  return status === "CONCLUIDO" || status === "CANCELADO";
}

export function podeResponderConvite(combinado: Combinado, usuario: UsuarioResumo) {
  if (estadoFinal(combinado.status) || userIsCreator(combinado, usuario)) return false;
  return (
    combinado.status === "AGUARDANDO_CONFIRMACAO" &&
    conviteStatusForUser(combinado, usuario) === "PENDENTE"
  );
}

export function podeConcluirCombinado(combinado: Combinado, usuario: UsuarioResumo) {
  if (combinado.status !== "ATIVO") return false;
  if (userIsCreator(combinado, usuario)) return true;
  return conviteStatusForUser(combinado, usuario) === "ACEITO";
}

export function podeEditarCombinado(combinado: Combinado, usuario: UsuarioResumo) {
  if (!userIsCreator(combinado, usuario) || estadoFinal(combinado.status)) return false;
  return combinado.status === "RASCUNHO" || combinado.status === "AGUARDANDO_CONFIRMACAO";
}

export function podeCancelarCombinado(combinado: Combinado, usuario: UsuarioResumo) {
  return userIsCreator(combinado, usuario) && !estadoFinal(combinado.status);
}

export function podeGerirConvitePendente(
  criador: boolean,
  statusConvite: ConviteStatus | undefined,
  statusCombinado: StatusCombinado,
) {
  return criador && statusConvite === "PENDENTE" && !estadoFinal(statusCombinado);
}
