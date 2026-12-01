import { useState } from "react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";

interface RefuseInviteModalProps {
  titulo: string;
  busy?: boolean;
  onConfirm: (motivo?: string) => void;
  onClose: () => void;
}

export function RefuseInviteModal({ titulo, busy, onConfirm, onClose }: RefuseInviteModalProps) {
  const [motivo, setMotivo] = useState("");
  return (
    <Modal title="Recusar convite" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-muted">
          Você está prestes a recusar o convite de <strong>{titulo}</strong>. O motivo é opcional.
        </p>
        <label className="block text-sm font-medium text-ink">
          Motivo da recusa (opcional)
          <textarea
            className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-primary"
            rows={4}
            value={motivo}
            onChange={(event) => setMotivo(event.target.value)}
            placeholder="Descreva o motivo da recusa"
          />
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Voltar
          </Button>
          <Button variant="danger" disabled={busy} onClick={() => onConfirm(motivo.trim() || undefined)}>
            {busy ? "Recusando..." : "Confirmar recusa"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
