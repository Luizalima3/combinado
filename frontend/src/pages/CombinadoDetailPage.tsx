import { useEffect, useState } from "react";

import axios from "axios";
import { Link, Navigate, useParams } from "react-router-dom";
import { getApiErrorMessage } from "../api/http";
import { ParticipantConfirmedList } from "../components/combinados/ParticipantConfirmedList";
import { CombinadoTimeline } from "../components/combinados/CombinadoTimeline";
import { CancelModal } from "../components/combinados/CancelModal";
import { FinalStateBanner } from "../components/combinados/FinalStateBanner";
import { RefuseInviteModal } from "../components/combinados/RefuseInviteModal";
import { RulesTermsCard } from "../components/combinados/RulesTermsCard";
import { InviteActionButtons } from "../components/invites/InviteActionButtons";
import { CategoryBadge } from "../components/ui/CategoryBadge";
import { Modal } from "../components/ui/Modal";
import { Spinner } from "../components/ui/Spinner";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  aceitarConvite,
  cancelarCombinado,
  concluirCombinado,
  cancelarConvite,
  getCombinadoById,
  listParticipantes,
  listarTarefas,
  recusarConvite,
  reenviarConvite,
} from "../services/combinadoService";
import type { Combinado, ParticipanteCombinado, TarefaCombinado } from "../types/combinado";
import {
  userIsCreator,
  userIsParticipant,
} from "../utils/combinadoMapper";
import {
  estadoFinal,
  podeCancelarCombinado,
  podeConcluirCombinado,
  podeEditarCombinado,
  podeResponderConvite,
} from "../utils/combinadoPermissions";

export function CombinadoDetailPage() {
  const { id } = useParams();
  const { sessionUser: user, hasRole } = useAuth();
  const { push } = useToast();
  const [combinado, setCombinado] = useState<Combinado | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [finishConfirm, setFinishConfirm] = useState(false);
  // US67 / Task #31692: modal de confirmação do cancelamento.
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [timelineRefreshKey, setTimelineRefreshKey] = useState(0);
  const [participantRefreshError, setParticipantRefreshError] = useState("");
  const [participantes, setParticipantes] = useState<ParticipanteCombinado[]>([]);
  const [tarefas, setTarefas] = useState<TarefaCombinado[]>([]);
  const [refuseOpen, setRefuseOpen] = useState(false);
  const [cancelInvite, setCancelInvite] = useState<ParticipanteCombinado | null>(null);

  useEffect(() => {
    async function load() {
      if (!id) return;
      setLoading(true);
      try {
        const data = await getCombinadoById(Number(id));
        if (
          !hasRole("ROLE_ADMIN") &&
          !userIsCreator(data, user) &&
          !userIsParticipant(data, user)
        ) {
          setForbidden(true);
          return;
        }
        setCombinado(data);
        const [people, tasks] = await Promise.all([
          listParticipantes(data.id).catch(() => []),
          listarTarefas(data.id).catch(() => []),
        ]);
        setParticipantes(
          people.map((pessoa) => ({
            id: pessoa.id,
            nome: pessoa.nome,
            email: pessoa.email,
            conviteStatus: pessoa.status,
            conviteId: pessoa.conviteId ?? undefined,
          })),
        );
        setTarefas(
          tasks.map((tarefa) => ({
            id: tarefa.id,
            descricao: tarefa.descricao,
            responsaveis: tarefa.responsaveis,
          })),
        );
      } catch (err) {
        setError(getApiErrorMessage(err, "Não foi possível carregar o combinado."));
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [id, user, hasRole]);

  const isCreator = combinado ? userIsCreator(combinado, user) : false;
  const combinadoId = id ? Number(id) : null;
  const leitura = combinado ? estadoFinal(combinado.status) : false;
  const canRespondInvite = combinado ? podeResponderConvite(combinado, user) : false;
  const podeConcluir = combinado ? podeConcluirCombinado(combinado, user) : false;
  const podeCancelar = combinado ? podeCancelarCombinado(combinado, user) : false;
  const podeEditar = combinado ? podeEditarCombinado(combinado, user) : false;

  useEffect(() => {
    if (combinadoId == null || !isCreator) return;

    let active = true;
    let refreshing = false;
    async function refreshCombinado() {
      if (refreshing) return;
      refreshing = true;
      try {
        const latest = await getCombinadoById(combinadoId);
        if (active) {
          setCombinado(latest);
          setParticipantRefreshError("");
        }
      } catch (err) {
        if (active) {
          setParticipantRefreshError(
            getApiErrorMessage(err, "Não foi possível atualizar o status dos participantes."),
          );
        }
      } finally {
        refreshing = false;
      }
    }

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshCombinado();
      }
    }, 5000);
    const handleFocus = () => void refreshCombinado();
    window.addEventListener("focus", handleFocus);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
    };
  }, [combinadoId, isCreator]);

  async function handleAccept() {
    if (!combinado) return;
    setBusy(true);
    try {
      const updated = await aceitarConvite(combinado.id, user);
      setCombinado(updated);
      setParticipantes((atual) =>
        atual.map((pessoa) =>
          pessoa.email.toLowerCase() === user.email.toLowerCase()
            ? { ...pessoa, conviteStatus: "ACEITO" }
            : pessoa,
        ),
      );
      setTimelineRefreshKey((current) => current + 1);
      push("success", "Convite aceito. Sua participação está confirmada.");
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível aceitar o convite."));
    } finally {
      setBusy(false);
    }
  }

  async function handleRefuse(motivo?: string) {
    if (!combinado) return;
    setBusy(true);
    try {
      const updated = await recusarConvite(combinado.id, user, motivo);
      setCombinado(updated);
      setParticipantes((atual) =>
        atual.map((pessoa) =>
          pessoa.email.toLowerCase() === user.email.toLowerCase()
            ? { ...pessoa, conviteStatus: "RECUSADO" }
            : pessoa,
        ),
      );
      setRefuseOpen(false);
      setTimelineRefreshKey((current) => current + 1);
      push("info", "Convite recusado.");
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível recusar o convite."));
    } finally {
      setBusy(false);
    }
  }

  async function handleResend(participante: ParticipanteCombinado) {
    if (!combinado || participante.conviteId == null) return;
    setBusy(true);
    try {
      await reenviarConvite(combinado.id, participante.conviteId);
      push("success", "Convite reenviado.");
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível reenviar o convite."));
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelInvite() {
    if (!combinado || cancelInvite?.conviteId == null) return;
    setBusy(true);
    try {
      await cancelarConvite(combinado.id, cancelInvite.conviteId);
      setParticipantes((atual) =>
        atual.map((pessoa) =>
          pessoa.conviteId === cancelInvite.conviteId
            ? { ...pessoa, conviteStatus: "EXPIRADO" }
            : pessoa,
        ),
      );
      setCancelInvite(null);
      push("success", "Convite cancelado.");
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível cancelar o convite."));
    } finally {
      setBusy(false);
    }
  }

  async function handleFinish() {
    if (!combinado || !finishConfirm) return;
    setBusy(true);
    try {
      const updated = await concluirCombinado(combinado.id);
      setCombinado(updated);
      setTimelineRefreshKey((current) => current + 1);
      setShowFinishModal(false);
      setFinishConfirm(false);
      push("success", "Combinado encerrado com sucesso.");
    } catch (err) {
      // US62 / Task #31672: exibe mensagem específica com os participantes pendentes
      let mensagem = getApiErrorMessage(err, "Não foi possível encerrar o combinado.");
      const pendentes =
        axios.isAxiosError(err) &&
        err.response?.status === 422 &&
        (err.response?.data as { pendentes?: string[] } | undefined)?.pendentes;
      if (Array.isArray(pendentes) && pendentes.length > 0) {
        mensagem += ` (${pendentes.join(", ")})`;
      }
      push("error", mensagem);
    } finally {
      setBusy(false);
    }
  }

  /** US67 / Task #31692: confirmação do cancelamento do combinado. */
  async function handleCancel(motivo?: string) {
    if (!combinado) return;
    setCancelling(true);
    try {
      const updated = await cancelarCombinado(combinado.id, motivo);
      setCombinado(updated);
      setTimelineRefreshKey((current) => current + 1);
      setShowCancelModal(false);
      push("success", "Combinado cancelado.");
    } catch (err) {
      push("error", getApiErrorMessage(err, "Não foi possível cancelar o combinado."));
    } finally {
      setCancelling(false);
    }
  }

  if (forbidden) return <Navigate to="/acesso-negado" replace />;
  if (loading) return <Spinner label="Carregando combinado..." />;
  if (error) {
    return (
      <div className="rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
        {error}
      </div>
    );
  }
  if (!combinado) return null;

  const participantesVisiveis = participantes.length
    ? participantes
    : combinado.extras.participantes;

  return (
    <section className="relative mx-auto max-w-3xl overflow-hidden rounded-2xl border border-line bg-card p-6">
      <FinalStateBanner status={combinado.status} />
      <Link to="/" className="mb-4 inline-block text-sm text-primary hover:underline">
        ← Voltar
      </Link>
      {leitura ? (
        <p className="mb-3 rounded-lg bg-bg px-3 py-2 text-sm font-medium text-muted">
          Este combinado está em estado final e disponível apenas para consulta.
        </p>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-semibold text-ink">{combinado.titulo}</h1>
        <StatusBadge status={combinado.status} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <CategoryBadge categoria={combinado.categoria} />
        <span className="rounded-full bg-bg px-2.5 py-1 text-xs text-muted">
          Prazo{" "}
          {combinado.dataPrazo
            ? new Date(`${combinado.dataPrazo}T00:00:00`).toLocaleDateString("pt-BR")
            : "não definido"}
        </span>
      </div>
      <p className="mt-4 text-sm text-ink">{combinado.descricao || "Sem descrição."}</p>

      <RulesTermsCard
        regras={
          combinado.extras.listaResponsabilidades?.length
            ? combinado.extras.listaResponsabilidades
            : combinado.responsabilidades && !combinado.responsabilidades.trim().startsWith("{")
              ? [combinado.responsabilidades]
              : []
        }
      />

      <h2 className="mt-8 text-sm font-semibold text-ink">Participantes do combinado</h2>
      <div className="mt-2">
        <ParticipantConfirmedList
          participantes={participantesVisiveis}
          criadorNome={combinado.criadorNome}
          statusCombinado={combinado.status}
          criador={isCreator}
          somenteLeitura={leitura}
          onResend={(pessoa) => void handleResend(pessoa)}
          onCancelInvite={setCancelInvite}
        />
      </div>

      <h2 className="mt-8 text-sm font-semibold text-ink">Tarefas</h2>
      {tarefas.length ? (
        <ul className="mt-2 space-y-2">
          {tarefas.map((tarefa) => (
            <li key={tarefa.id ?? tarefa.descricao} className="rounded-xl border border-line px-3 py-2 text-sm">
              <p className="font-medium text-ink">{tarefa.descricao}</p>
              <p className="text-xs text-muted">
                {(tarefa.responsaveis ?? []).map((pessoa) => pessoa.nome).join(", ") || "Sem responsável"}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">Nenhuma tarefa cadastrada.</p>
      )}
      {participantRefreshError ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {participantRefreshError}
        </p>
      ) : null}

      <CombinadoTimeline
        combinadoId={combinado.id}
        refreshKey={timelineRefreshKey}
      />

      {canRespondInvite ? (
        <div className="mt-8 rounded-xl border border-warn/30 bg-warn-soft/40 p-4">
          <p className="mb-3 text-sm text-ink">Este convite está pendente de resposta.</p>
          <InviteActionButtons
            busy={busy}
            onAccept={() => void handleAccept()}
            onRefuse={() => setRefuseOpen(true)}
          />
        </div>
      ) : null}

      {podeEditar ? (
        <div className="mt-8 flex justify-end">
          <Link
            to={`/combinados/novo?from=${combinado.id}`}
            className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-bg"
          >
            Editar
          </Link>
        </div>
      ) : null}

      {podeConcluir ? (
        <div className="mt-8 flex justify-end">
          <button
            type="button"
            className="rounded-lg bg-mint px-4 py-2 text-sm font-semibold text-white"
            onClick={() => setShowFinishModal(true)}
          >
            Concluir combinado
          </button>
        </div>
      ) : null}

      {podeCancelar ? (
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            disabled={cancelling}
            className="rounded-lg border border-danger px-4 py-2 text-sm font-semibold text-danger hover:bg-danger-soft disabled:opacity-60"
            onClick={() => setShowCancelModal(true)}
          >
            Cancelar combinado
          </button>
        </div>
      ) : null}

      {showFinishModal ? (
        <Modal title="Concluir combinado" onClose={() => setShowFinishModal(false)}>
          <p className="text-sm text-muted">
            Confirme que deseja marcar <strong>{combinado.titulo}</strong> como concluído. Esta ação
            altera o status do acordo para encerrado.
          </p>
          <label className="mt-4 flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={finishConfirm}
              onChange={(event) => setFinishConfirm(event.target.checked)}
            />
            Confirmo que o combinado foi cumprido e pode ser encerrado.
          </label>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className="rounded-lg border border-line px-3 py-2 text-sm"
              onClick={() => setShowFinishModal(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!finishConfirm || busy}
              className="rounded-lg bg-mint px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
              onClick={() => void handleFinish()}
            >
              {busy ? "Encerrando..." : "Confirmar encerramento"}
            </button>
          </div>
        </Modal>
      ) : null}

      {refuseOpen ? (
        <RefuseInviteModal
          titulo={combinado.titulo}
          busy={busy}
          onConfirm={(motivo) => void handleRefuse(motivo)}
          onClose={() => setRefuseOpen(false)}
        />
      ) : null}

      {cancelInvite ? (
        <Modal title="Cancelar convite" onClose={() => setCancelInvite(null)}>
          <p className="text-sm text-muted">
            Confirma o cancelamento do convite de <strong>{cancelInvite.nome}</strong>?
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="rounded-lg border border-line px-3 py-2 text-sm" onClick={() => setCancelInvite(null)}>
              Voltar
            </button>
            <button
              type="button"
              className="rounded-lg bg-danger px-3 py-2 text-sm font-semibold text-white"
              disabled={busy}
              onClick={() => void handleCancelInvite()}
            >
              Confirmar cancelamento
            </button>
          </div>
        </Modal>
      ) : null}

      {showCancelModal ? (
        <CancelModal
          titulo={combinado.titulo}
          busy={cancelling}
          onConfirm={(motivo) => void handleCancel(motivo)}
          onClose={() => setShowCancelModal(false)}
        />
      ) : null}
    </section>
  );
}
