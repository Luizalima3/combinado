import { useMemo } from "react";
import { Link } from "react-router-dom";
import type { Combinado, ConviteStatus, UsuarioResumo } from "../../types/combinado";
import { STATUS_LABELS } from "../../types/combinado";
import { conviteStatusForUser } from "../../utils/combinadoMapper";
import { estadoFinal, podeConcluirCombinado, podeCancelarCombinado } from "../../utils/combinadoPermissions";
import { CategoryBadge } from "../ui/CategoryBadge";
import { ConviteStatusBadge } from "../ui/ConviteStatusBadge";
import { StatusBadge } from "../ui/StatusBadge";

function formatDate(value?: string) {
  if (!value) return "Sem prazo";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("pt-BR");
}

function participantCount(combinado: Combinado) {
  const extras = combinado.extras.participantes.filter(
    (p) => p.nome.trim().toLowerCase() !== combinado.criadorNome.trim().toLowerCase(),
  );
  if (extras.length) return extras.length;
  if (!combinado.participanteNome || combinado.participanteNome === "—") return 0;
  return combinado.participanteNome.split(",").filter(Boolean).length;
}

const CONVITE_CLASS: Record<ConviteStatus, string> = {
  PENDENTE: "border-amber-300 bg-warn-soft",
  ACEITO: "border-mint/40",
  RECUSADO: "border-danger/30",
};

interface CombinadoCardProps {
  combinado: Combinado;
  currentUser: UsuarioResumo;
  variant: "criado" | "recebido";
  onAccept?: (combinado: Combinado) => void;
  onRefuse?: (combinado: Combinado) => void;
  onOpen?: (combinado: Combinado) => void;
  /** Dispara a conclusão do combinado pelo criador. */
  onConclude?: (combinado: Combinado) => void;
  /** US67 / Task #31692: abre o modal de confirmação do cancelamento (apenas criador). */
  onCancel?: (combinado: Combinado) => void;
  onDiscard?: (combinado: Combinado) => void;
  busy?: boolean;
}

export function CombinadoCard({
  combinado,
  currentUser,
  variant,
  onAccept,
  onRefuse,
  onOpen,
  onConclude,
  onCancel,
  onDiscard,
  busy,
}: CombinadoCardProps) {
  const convite = useMemo(
    () => conviteStatusForUser(combinado, currentUser),
    [combinado, currentUser],
  );
  const pending = variant === "recebido" && convite === "PENDENTE";
  const finalizado = estadoFinal(combinado.status);
  const podeConcluir = podeConcluirCombinado(combinado, currentUser);
  const podeCancelar = variant === "criado" && podeCancelarCombinado(combinado, currentUser);

  return (
    <article
      className={`rounded-2xl border bg-card p-5 shadow-sm transition hover:shadow-md ${
        pending ? CONVITE_CLASS.PENDENTE : "border-line"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-ink">{combinado.titulo}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
            <CategoryBadge categoria={combinado.categoria} />
            <span>Prazo {formatDate(combinado.dataPrazo)}</span>
          </div>
        </div>
        <StatusBadge status={combinado.status} />
      </div>

      {variant === "recebido" ? (
        <p className="mt-3 text-sm text-ink">
          Convite de <strong>{combinado.criadorNome}</strong>
          {pending ? (
            <span className="ml-2 rounded-full bg-warn px-2 py-0.5 text-[11px] font-semibold text-white">
              Novo
            </span>
          ) : null}
        </p>
      ) : null}

      <p className="mt-3 line-clamp-2 text-sm text-muted">
        {combinado.descricao || "Sem descrição."}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
        <span>{participantCount(combinado)} participante(s)</span>
        {variant === "recebido" ? (
          <span className="flex items-center gap-2">
            <ConviteStatusBadge status={convite} />
            {convite === "ACEITO" ? (
              <span className="rounded-full bg-mint-soft px-2 py-0.5 text-[11px] font-semibold text-mint-dark">
                Confirmado
              </span>
            ) : null}
          </span>
        ) : (
          <span>{STATUS_LABELS[combinado.status]}</span>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          to={`/combinados/${combinado.id}`}
          className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-bg"
        >
          Detalhes
        </Link>
        <button
          type="button"
          className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary-soft"
          onClick={() => onOpen?.(combinado)}
        >
          Ver convite
        </button>
        {variant === "criado" && combinado.status === "RASCUNHO" ? (
          <>
            <Link
              to={`/combinados/novo?from=${combinado.id}`}
              className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-bg"
            >
              Continuar rascunho
            </Link>
            {onDiscard ? (
              <button
                type="button"
                disabled={busy}
                className="rounded-lg border border-danger px-3 py-1.5 text-sm font-medium text-danger hover:bg-danger-soft disabled:opacity-60"
                onClick={() => onDiscard(combinado)}
              >
                Descartar rascunho
              </button>
            ) : null}
          </>
        ) : null}
        {pending && !finalizado ? (
          <>
            <button
              type="button"
              disabled={busy}
              className="rounded-lg bg-mint px-3 py-1.5 text-sm font-semibold text-white hover:bg-mint-dark disabled:opacity-60"
              onClick={() => onAccept?.(combinado)}
            >
              Aceitar
            </button>
            <button
              type="button"
              disabled={busy}
              className="rounded-lg bg-danger px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
              onClick={() => onRefuse?.(combinado)}
            >
              Recusar
            </button>
          </>
        ) : null}
        {finalizado ? (
          <span className="rounded-lg bg-bg px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            Somente leitura
          </span>
        ) : null}
        {podeConcluir ? (
          <button
            type="button"
            disabled={busy}
            className="rounded-lg bg-mint px-3 py-1.5 text-sm font-semibold text-white hover:bg-mint-dark disabled:opacity-60"
            onClick={() => onConclude?.(combinado)}
          >
            Concluir
          </button>
        ) : null}
        {podeCancelar && onCancel ? (
          <button
            type="button"
            disabled={busy}
            className="rounded-lg border border-danger px-3 py-1.5 text-sm font-semibold text-danger hover:bg-danger-soft disabled:opacity-60"
            onClick={() => onCancel(combinado)}
          >
            Cancelar
          </button>
        ) : null}
      </div>
    </article>
  );
}
