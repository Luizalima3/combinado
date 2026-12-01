import type { ParticipanteCombinado, StatusCombinado } from "../../types/combinado";
import { podeGerirConvitePendente } from "../../utils/combinadoPermissions";
import { ConviteStatusBadge } from "../ui/ConviteStatusBadge";
import { Button } from "../ui/Button";

function initials(nome: string) {
  const parts = nome.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface ParticipantConfirmedListProps {
  participantes: ParticipanteCombinado[];
  criadorNome?: string;
  statusCombinado?: StatusCombinado;
  criador?: boolean;
  somenteLeitura?: boolean;
  busyId?: number | null;
  onResend?: (participante: ParticipanteCombinado) => void;
  onCancelInvite?: (participante: ParticipanteCombinado) => void;
}

export function ParticipantConfirmedList({
  participantes,
  criadorNome,
  statusCombinado = "AGUARDANDO_CONFIRMACAO",
  criador = false,
  somenteLeitura = false,
  busyId,
  onResend,
  onCancelInvite,
}: ParticipantConfirmedListProps) {
  const linhas = [...participantes];
  if (
    criadorNome &&
    !linhas.some((item) => item.nome.trim().toLowerCase() === criadorNome.trim().toLowerCase())
  ) {
    linhas.unshift({ nome: criadorNome, email: "", conviteStatus: "ACEITO" });
  }

  if (!linhas.length) {
    return <p className="text-sm text-muted">Nenhum participante convidado.</p>;
  }

  return (
    <ul className="space-y-2">
      {linhas.map((participante) => {
        const organizador =
          !!criadorNome &&
          participante.nome.trim().toLowerCase() === criadorNome.trim().toLowerCase();
        const gerir =
          !somenteLeitura &&
          !organizador &&
          podeGerirConvitePendente(criador, participante.conviteStatus, statusCombinado) &&
          typeof participante.conviteId === "number";
        return (
          <li
            key={`${participante.email}-${participante.nome}-${participante.conviteId ?? "org"}`}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-bg px-3 py-2"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-dark"
                aria-hidden
              >
                {initials(participante.nome)}
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 truncate text-sm font-medium text-ink">
                  {participante.nome}
                  {organizador ? (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                      Organizador
                    </span>
                  ) : null}
                </p>
                {participante.email ? (
                  <p className="truncate text-xs text-muted">{participante.email}</p>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {organizador ? null : (
                <ConviteStatusBadge status={participante.conviteStatus ?? "PENDENTE"} />
              )}
              {gerir ? (
                <>
                  <Button
                    variant="secondary"
                    disabled={busyId === participante.conviteId}
                    onClick={() => onResend?.(participante)}
                  >
                    Reenviar Convite
                  </Button>
                  <Button
                    variant="danger"
                    disabled={busyId === participante.conviteId}
                    onClick={() => onCancelInvite?.(participante)}
                  >
                    Cancelar Convite
                  </Button>
                </>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
