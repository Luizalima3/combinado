import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { getApiErrorMessage } from "../api/http";
import { CombinadoCard } from "../components/combinados/CombinadoCard";
import { CombinadoFilters } from "../components/combinados/CombinadoFilters";
import { CombinadoPager } from "../components/combinados/CombinadoPager";
import { CancelModal } from "../components/combinados/CancelModal";
import { RefuseInviteModal } from "../components/combinados/RefuseInviteModal";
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
  descartarRascunho,
  cancelarConvite,
  getCombinadoById,
  listCriados,
  listParticipantes,
  listPlataforma,
  listRecebidos,
  recusarConvite,
  reenviarConvite,
  type ParticipanteConvidado,
} from "../services/combinadoService";
import type { Combinado } from "../types/combinado";
import { conviteStatusForUser, userIsCreator, userIsParticipant } from "../utils/combinadoMapper";
import {
  FILTRO_PADRAO,
  filtrarCombinados,
  filtrosAtivos,
  ordenarCombinados,
  paginar,
  type FiltroCombinados,
} from "../utils/combinadoQuery";
import { podeGerirConvitePendente } from "../utils/combinadoPermissions";

type Tab = "criados" | "recebidos";

export function DashboardPage() {
  const { sessionUser: user, hasRole } = useAuth();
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
  const [discardTarget, setDiscardTarget] = useState<Combinado | null>(null);
  const [refuseTarget, setRefuseTarget] = useState<Combinado | null>(null);
  const [refuseConfirmOpen, setRefuseConfirmOpen] = useState(false);
  const [refuseReason, setRefuseReason] = useState("");
  const [adminView, setAdminView] = useState(false);
  const [filtro, setFiltro] = useState<FiltroCombinados>(FILTRO_PADRAO);
  const [pagina, setPagina] = useState(1);
  const [cancelInvite, setCancelInvite] = useState<ParticipanteConvidado | null>(null);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [created, received] = await Promise.all([
        adminView ? listPlataforma() : listCriados(),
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
  }, [user, adminView]);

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
      await load();
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível aceitar o convite."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRefuseConfirm(motivo?: string) {
    if (!refuseTarget) return;
    setBusyId(refuseTarget.id);
    try {
      const updated = await recusarConvite(refuseTarget.id, user, motivo ?? refuseReason);
      push("info", "Convite recusado.");
      setRefuseTarget(null);
      setRefuseConfirmOpen(false);
      setRefuseReason("");
      setInvite(null);
      setRecebidos((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      await load();
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível recusar o convite."));
    } finally {
      setBusyId(null);
    }
  }

  async function openInvite(combinado: Combinado) {
    try {
      const fresh = await getCombinadoById(combinado.id);
      if (!hasRole("ROLE_ADMIN") && !userIsCreator(fresh, user) && !userIsParticipant(fresh, user)) {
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

  const listaBase = tab === "criados" ? criados : recebidos;
  const listaFiltrada = useMemo(
    () => ordenarCombinados(filtrarCombinados(listaBase, filtro, tab, user), filtro.ordenacao),
    [listaBase, filtro, tab, user],
  );
  const paginaAtual = paginar(listaFiltrada, pagina);

  useEffect(() => {
    setPagina(1);
  }, [tab, filtro, adminView]);

  async function handleResend(participante: ParticipanteConvidado) {
    if (!invite || participante.conviteId == null) return;
    setBusyId(participante.conviteId);
    try {
      await reenviarConvite(invite.id, participante.conviteId);
      push("success", "Convite reenviado.");
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível reenviar o convite."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancelInvite() {
    if (!invite || cancelInvite?.conviteId == null) return;
    setBusyId(cancelInvite.conviteId);
    try {
      await cancelarConvite(invite.id, cancelInvite.conviteId);
      push("success", "Convite cancelado.");
      setInviteParticipants((items) =>
        items.map((item) =>
          item.conviteId === cancelInvite.conviteId ? { ...item, status: "EXPIRADO" } : item,
        ),
      );
      setCancelInvite(null);
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível cancelar o convite."));
    } finally {
      setBusyId(null);
    }
  }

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

      {hasRole("ROLE_ADMIN") ? (
        <label className="mb-4 flex items-center gap-2 text-sm font-medium text-ink">
          <input
            type="checkbox"
            checked={adminView}
            onChange={(event) => setAdminView(event.target.checked)}
          />
          Visualizar todos os acordos da plataforma
        </label>
      ) : null}

      <CombinadoFilters
        value={filtro}
        onChange={setFiltro}
        onClear={() => setFiltro(FILTRO_PADRAO)}
      />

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
      ) : listaBase.length === 0 && !filtrosAtivos(filtro) ? (
        tab === "criados" ? (
          <EmptyState
            title="Você ainda não criou nenhum combinado"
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
      ) : listaFiltrada.length === 0 ? (
        <EmptyState
          title="Nenhum combinado encontrado"
          description="Ajuste a busca ou limpe os filtros para ver os demais registros."
          action={
            <button
              type="button"
              className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink"
              onClick={() => setFiltro(FILTRO_PADRAO)}
            >
              Limpar filtros
            </button>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {paginaAtual.itens.map((combinado) => (
              <CombinadoCard
                key={combinado.id}
                combinado={combinado}
                currentUser={user}
                variant={tab === "criados" ? "criado" : "recebido"}
                busy={busyId === combinado.id}
                onOpen={openInvite}
                onAccept={handleAccept}
                onRefuse={(item) => {
                  setRefuseTarget(item);
                  setRefuseConfirmOpen(true);
                }}
                onConclude={handleConclude}
                onCancel={openCancel}
                onDiscard={setDiscardTarget}
              />
            ))}
          </div>
          <CombinadoPager
            pagina={paginaAtual.pagina}
            totalPaginas={paginaAtual.totalPaginas}
            total={paginaAtual.total}
            onChange={setPagina}
          />
        </>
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
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <ConviteStatusBadge status={participant.status} />
                        {podeGerirConvitePendente(true, participant.status, invite.status) &&
                        participant.conviteId != null ? (
                          <>
                            <button
                              type="button"
                              className="rounded-lg border border-line px-2 py-1 text-xs font-semibold text-ink"
                              disabled={busyId === participant.conviteId}
                              onClick={() => void handleResend(participant)}
                            >
                              Reenviar Convite
                            </button>
                            <button
                              type="button"
                              className="rounded-lg bg-danger px-2 py-1 text-xs font-semibold text-white"
                              disabled={busyId === participant.conviteId}
                              onClick={() => setCancelInvite(participant)}
                            >
                              Cancelar Convite
                            </button>
                          </>
                        ) : null}
                      </div>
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
        <RefuseInviteModal
          titulo={refuseTarget.titulo}
          busy={busyId === refuseTarget.id}
          onConfirm={(motivo) => void handleRefuseConfirm(motivo)}
          onClose={() => {
            setRefuseConfirmOpen(false);
            setRefuseTarget(null);
            setRefuseReason("");
          }}
        />
      ) : null}
      {cancelInvite ? (
        <Modal title="Cancelar convite" onClose={() => setCancelInvite(null)}>
          <p className="text-sm text-muted">
            Confirma o cancelamento do convite de <strong>{cancelInvite.nome}</strong>? O convite
            pendente será inativado.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className="rounded-lg border border-line px-3 py-2 text-sm"
              onClick={() => setCancelInvite(null)}
            >
              Voltar
            </button>
            <button
              type="button"
              className="rounded-lg bg-danger px-3 py-2 text-sm font-semibold text-white"
              disabled={busyId === cancelInvite.conviteId}
              onClick={() => void handleCancelInvite()}
            >
              {busyId === cancelInvite.conviteId ? "Cancelando..." : "Confirmar cancelamento"}
            </button>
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
                onClick={() => setDiscardTarget(null)}
                disabled={busyId === discardTarget.id}
              >
                Manter rascunho
              </button>
              <button
                type="button"
                className="rounded-lg bg-danger px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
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
