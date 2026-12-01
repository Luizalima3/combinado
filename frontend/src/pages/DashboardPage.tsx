import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { getApiErrorMessage } from "../api/http";
import { CombinadoCard } from "../components/combinados/CombinadoCard";
import { CancelModal } from "../components/combinados/CancelModal";
import { EmptyState } from "../components/ui/EmptyState";
import { Modal } from "../components/ui/Modal";
import { CardSkeleton } from "../components/ui/Spinner";
import { InviteActionButtons } from "../components/invites/InviteActionButtons";
import { CategoryBadge } from "../components/ui/CategoryBadge";
import { ConviteStatusBadge } from "../components/ui/ConviteStatusBadge";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  aceitarConvite,
  cancelarCombinado,
  concluirCombinado,
  excluirRascunho,
  descartarRascunho,
  getCombinadoById,
  listCriados,
  listParticipantes,
  listRecebidos,
  recusarConvite,
  type ParticipanteConvidado,
} from "../services/combinadoService";
import type { Combinado } from "../types/combinado";
import { conviteStatusForUser, userIsCreator, userIsParticipant } from "../utils/combinadoMapper";

type Tab = "criados" | "recebidos";

export function DashboardPage() {
  const { sessionUser: user } = useAuth();
  const { push } = useToast();
  const [tab, setTab] = useState<Tab>("criados");
  const [criados, setCriados] = useState<Combinado[]>([]);
  const [recebidos, setRecebidos] = useState<Combinado[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [invite, setInvite] = useState<Combinado | null>(null);
  const [inviteParticipants, setInviteParticipants] = useState<ParticipanteConvidado[]>([]);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [participantsError, setParticipantsError] = useState("");
  const [acceptedInvite, setAcceptedInvite] = useState<Combinado | null>(null);
  // US67 / Task #31692: combinado alvo do modal de confirmação do cancelamento.
  const [cancelTarget, setCancelTarget] = useState<Combinado | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [deleteDraftTarget, setDeleteDraftTarget] = useState<Combinado | null>(null);
  const [deletingDraft, setDeletingDraft] = useState(false);
  const [discardTarget, setDiscardTarget] = useState<Combinado | null>(null);
  const [refuseTarget, setRefuseTarget] = useState<Combinado | null>(null);
  const [refuseConfirmOpen, setRefuseConfirmOpen] = useState(false);
  const [refuseReason, setRefuseReason] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [created, received] = await Promise.all([
        listCriados(),
        listRecebidos(user),
      ]);
      setCriados(created);
      setRecebidos(received);
    } catch (err) {
      setError(getApiErrorMessage(err, "Não foi possível carregar os combinados."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recarrega quando a sessão muda
  }, [user]);

  const openInviteId = invite?.id;
  useEffect(() => {
    if (tab !== "criados" || openInviteId == null) return;

    let active = true;
    async function refreshParticipants() {
      try {
        const participants = await listParticipantes(openInviteId);
        if (active) {
          setInviteParticipants(participants);
          setParticipantsError("");
        }
      } catch (err) {
        if (active) {
          setParticipantsError(
            getApiErrorMessage(err, "Não foi possível atualizar os participantes."),
          );
        }
      }
    }

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshParticipants();
      }
    }, 5000);
    const handleFocus = () => void refreshParticipants();
    window.addEventListener("focus", handleFocus);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
    };
  }, [openInviteId, tab]);

  const pendingCount = recebidos.filter(
    (item) => conviteStatusForUser(item, user) === "PENDENTE",
  ).length;

  async function handleAccept(combinado: Combinado) {
    setBusyId(combinado.id);
    try {
      const updated = await aceitarConvite(combinado.id, user);
      push("success", "Convite aceito com sucesso.");
      setInvite(null);
      setAcceptedInvite(updated);
      setRecebidos((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível aceitar o convite."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRefuseConfirm() {
    if (!refuseTarget) return;
    setBusyId(refuseTarget.id);
    try {
      const updated = await recusarConvite(refuseTarget.id, user, refuseReason);
      push("info", "Convite recusado.");
      setRefuseTarget(null);
      setRefuseConfirmOpen(false);
      setRefuseReason("");
      setInvite(null);
      setRecebidos((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível recusar o convite."));
    } finally {
      setBusyId(null);
    }
  }

  async function openInvite(combinado: Combinado) {
    try {
      const fresh = await getCombinadoById(combinado.id);
      if (!userIsCreator(fresh, user) && !userIsParticipant(fresh, user)) {
        window.dispatchEvent(new CustomEvent("combinado:forbidden"));
        return;
      }
      setInvite(fresh);
      setInviteParticipants([]);
      setParticipantsError("");

      if (tab === "criados") {
        setParticipantsLoading(true);
        try {
          setInviteParticipants(await listParticipantes(fresh.id));
        } catch (err) {
          setParticipantsError(
            getApiErrorMessage(err, "Não foi possível carregar os participantes."),
          );
        } finally {
          setParticipantsLoading(false);
        }
      }
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível abrir o convite."));
    }
  }

  /** Conclusão a partir do card pelo criador do combinado. */
  async function handleConclude(combinado: Combinado) {
    setBusyId(combinado.id);
    try {
      const updated = await concluirCombinado(combinado.id);
      push("success", "Combinado concluído com sucesso.");
      setInvite(null);
      setCriados((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      setRecebidos((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      await load();
    } catch (err) {
      let mensagem = getApiErrorMessage(err, "Não foi possível concluir o combinado.");
      if (axios.isAxiosError(err) && err.response?.status === 422) {
        const pendentes = (err.response?.data as { pendentes?: string[] } | undefined)?.pendentes;
        if (Array.isArray(pendentes) && pendentes.length) {
          mensagem += ` (${pendentes.join(", ")})`;
        }
      }
      push("error", mensagem);
    } finally {
      setBusyId(null);
    }
  }

  /** US67 / Task #31692: abre o modal de confirmação do cancelamento. */
  function openCancel(combinado: Combinado) {
    setCancelTarget(combinado);
  }

  async function handleConfirmCancel(motivo?: string) {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const updated = await cancelarCombinado(cancelTarget.id, motivo);
      push("success", "Combinado cancelado.");
      setCancelTarget(null);
      setCriados((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      setRecebidos((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      await load();
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível cancelar o combinado."));
    } finally {
      setCancelling(false);
    }
  }

  async function handleConfirmDeleteDraft() {
    if (!deleteDraftTarget) return;
    setDeletingDraft(true);
    try {
      await excluirRascunho(deleteDraftTarget.id);
      push("success", "Rascunho excluído com sucesso.");
      const removedId = deleteDraftTarget.id;
      setDeleteDraftTarget(null);
      setCriados((items) => items.filter((item) => item.id !== removedId));
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível excluir o rascunho."));
    } finally {
      setDeletingDraft(false);
  async function handleDiscardDraft() {
    if (!discardTarget) return;
    setBusyId(discardTarget.id);
    try {
      await descartarRascunho(discardTarget.id);
      push("success", "Rascunho descartado.");
      setDiscardTarget(null);
      await load();
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível descartar o rascunho."));
    } finally {
      setBusyId(null);
    }
  }

  const list = tab === "criados" ? criados : recebidos;

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Meus combinados</h1>
          <p className="mt-1 text-sm text-muted">
            Acompanhe os acordos que você criou e os convites recebidos.
          </p>
        </div>
        <Link
          to="/combinados/novo"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark"
        >
          Novo combinado
        </Link>
      </div>

      <div className="mb-5 flex gap-2 border-b border-line">
        <TabButton active={tab === "criados"} onClick={() => setTab("criados")}>
          Combinados criados
        </TabButton>
        <TabButton active={tab === "recebidos"} onClick={() => setTab("recebidos")}>
          Convites recebidos
          {pendingCount ? (
            <span className="ml-2 rounded-full bg-warn px-2 py-0.5 text-[11px] text-white">
              {pendingCount}
            </span>
          ) : null}
        </TabButton>
      </div>

      {error ? (
        <div className="mb-4 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : list.length === 0 ? (
        tab === "criados" ? (
          <EmptyState
            title="Você ainda não criou combinados"
            description="Crie o primeiro acordo com título, categoria, prazo e participantes."
            action={
              <Link
                to="/combinados/novo"
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white"
              >
                Criar combinado
              </Link>
            }
          />
        ) : (
          <EmptyState
            title="Você não possui convites de combinados no momento"
            description="Quando alguém te convidar, o convite aparece aqui para aceitar ou recusar."
          />
        )
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((combinado) => (
            <CombinadoCard
              key={combinado.id}
              combinado={combinado}
              currentUser={user}
              variant={tab === "criados" ? "criado" : "recebido"}
              busy={busyId === combinado.id}
              onOpen={openInvite}
              onAccept={handleAccept}
              onDeleteDraft={(item) => setDeleteDraftTarget(item)}
              onRefuse={(item) => {
                setRefuseTarget(item);
                setRefuseConfirmOpen(true);
              }}
              onRefuse={(item) => setRefuseTarget(item)}
              onConclude={handleConclude}
              onCancel={openCancel}
              onDiscard={setDiscardTarget}
            />
          ))}
        </div>
      )}

      {invite ? (
        <Modal title="Convite do combinado" onClose={() => setInvite(null)}>
          <p className="text-sm text-muted">Enviado por {invite.criadorNome}</p>
          <h3 className="mt-2 text-xl font-semibold text-ink">{invite.titulo}</h3>
          <p className="mt-2 text-sm text-ink">{invite.descricao || "Sem descrição."}</p>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {tab === "recebidos" ? (
              <ConviteStatusBadge status={conviteStatusForUser(invite, user)} />
            ) : (
              <StatusBadge status={invite.status} />
            )}
            <CategoryBadge categoria={invite.categoria} />
            <span className="rounded-full bg-bg px-2.5 py-1 text-muted">
              Prazo: {invite.dataPrazo ? new Date(`${invite.dataPrazo}T00:00:00`).toLocaleDateString("pt-BR") : "Não definido"}
            </span>
          </div>
          {tab === "criados" ? (
            <div className="mt-5">
              <h4 className="text-sm font-semibold text-ink">Participantes convidados</h4>
              {participantsLoading ? (
                <p className="mt-2 text-sm text-muted">Carregando participantes...</p>
              ) : participantsError ? (
                <p className="mt-2 text-sm text-danger">{participantsError}</p>
              ) : inviteParticipants.length ? (
                <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
                  {inviteParticipants.map((participant) => (
                    <li
                      key={participant.id}
                      className="flex items-center justify-between gap-3 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">{participant.nome}</p>
                        <p className="mt-0.5 truncate text-xs text-muted">{participant.email}</p>
                      </div>
                      <ConviteStatusBadge status={participant.status} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted">Nenhum participante encontrado.</p>
              )}
            </div>
          ) : null}
          {invite.extras.mensagemConvite ? (
            <p className="mt-4 rounded-lg bg-bg p-3 text-sm text-ink">
              “{invite.extras.mensagemConvite}”
            </p>
          ) : null}
          <div className="mt-5 flex justify-end gap-2">
            {tab === "recebidos" && conviteStatusForUser(invite, user) === "PENDENTE" ? (
              <InviteActionButtons
                busy={busyId === invite.id}
                onAccept={() => void handleAccept(invite)}
                onRefuse={() => {
                  setRefuseTarget(invite);
                  setRefuseConfirmOpen(true);
                }}
              />
            ) : (
              <button
                type="button"
                className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white"
                onClick={() => setInvite(null)}
              >
                Fechar
              </button>
            )}
          </div>
        </Modal>
      ) : null}

      {acceptedInvite ? (
        <Modal title="Convite aceito" onClose={() => setAcceptedInvite(null)}>
          <div className="space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-mint/20 text-xl text-mint">
              ✓
            </div>
            <div>
              <p className="text-lg font-semibold text-ink">Você aceitou o convite.</p>
              <p className="mt-1 text-sm text-muted">
                {acceptedInvite.status === "ATIVO"
                  ? "Todos os participantes aceitaram; o combinado está ativo."
                  : "Sua participação foi confirmada. O combinado permanece aguardando a resposta dos demais participantes."}
              </p>
            </div>
            <div className="rounded-xl bg-bg p-3 text-sm text-ink">
              <span className="font-medium">Combinado:</span> {acceptedInvite.titulo}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark"
                onClick={() => setAcceptedInvite(null)}
              >
                Fechar
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      {refuseConfirmOpen && refuseTarget ? (
        <Modal title="Confirmar recusa" onClose={() => {
          setRefuseConfirmOpen(false);
          setRefuseTarget(null);
          setRefuseReason("");
        }}>
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Você está prestes a recusar o convite de <strong>{refuseTarget.titulo}</strong>.
              Essa ação registra a resposta e não pode ser desfeita.
            </p>
            <label className="block text-sm font-medium text-ink">
              Motivo da recusa (opcional)
              <textarea
                className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-primary"
                rows={4}
                value={refuseReason}
                onChange={(event) => setRefuseReason(event.target.value)}
                placeholder="Descreva o motivo da recusa"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink"
                onClick={() => {
                  setRefuseConfirmOpen(false);
                  setRefuseTarget(null);
                  setRefuseReason("");
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="rounded-lg bg-danger px-3 py-2 text-sm font-semibold text-white"
                onClick={() => void handleRefuseConfirm()}
                disabled={!!busyId}
              >
                {busyId === refuseTarget.id ? "Confirmando..." : "Confirmar recusa"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
      {cancelTarget ? (
        <CancelModal
          titulo={cancelTarget.titulo}
          busy={cancelling}
          onConfirm={(motivo) => void handleConfirmCancel(motivo)}
          onClose={() => setCancelTarget(null)}
        />
      ) : null}
      {deleteDraftTarget ? (
        <Modal
          title="Excluir rascunho"
          onClose={() => {
            if (!deletingDraft) setDeleteDraftTarget(null);
          }}
        >
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Tem certeza que deseja descartar e excluir definitivamente o rascunho{" "}
              <strong>{deleteDraftTarget.titulo}</strong>? Esta ação não pode ser desfeita.
      {discardTarget ? (
        <Modal title="Descartar rascunho" onClose={() => setDiscardTarget(null)}>
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Deseja descartar o rascunho <strong>{discardTarget.titulo}</strong>? Essa ação não
              pode ser desfeita.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink"
                disabled={deletingDraft}
                onClick={() => setDeleteDraftTarget(null)}
              >
                Cancelar
                onClick={() => setDiscardTarget(null)}
                disabled={busyId === discardTarget.id}
              >
                Manter rascunho
              </button>
              <button
                type="button"
                className="rounded-lg bg-danger px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
                disabled={deletingDraft}
                onClick={() => void handleConfirmDeleteDraft()}
              >
                {deletingDraft ? "Excluindo..." : "Confirmar exclusão"}
                onClick={() => void handleDiscardDraft()}
                disabled={busyId === discardTarget.id}
              >
                {busyId === discardTarget.id ? "Descartando..." : "Descartar"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </section>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
        active ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
