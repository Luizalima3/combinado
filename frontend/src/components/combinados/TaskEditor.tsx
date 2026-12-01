import type { ParticipanteCombinado } from "../../types/combinado";
import type { TarefaPayload } from "../../services/combinadoService";
import { Button } from "../ui/Button";
import { TextField } from "../ui/TextField";

export interface TarefaFormItem {
  descricao: string;
  responsavelId: number | "";
}

interface TaskEditorProps {
  tarefas: TarefaFormItem[];
  participantes: ParticipanteCombinado[];
  criador?: { id?: number; nome: string };
  disabled?: boolean;
  onChange: (tarefas: TarefaFormItem[]) => void;
}

export function TaskEditor({ tarefas, participantes, criador, disabled, onChange }: TaskEditorProps) {
  const opcoes = [
    ...(criador?.id ? [{ id: criador.id, nome: `${criador.nome} (você)` }] : []),
    ...participantes
      .filter((participante): participante is ParticipanteCombinado & { id: number } =>
        typeof participante.id === "number",
      )
      .map((participante) => ({ id: participante.id, nome: participante.nome })),
  ];

  function atualizar(index: number, parcial: Partial<TarefaFormItem>) {
    onChange(tarefas.map((item, i) => (i === index ? { ...item, ...parcial } : item)));
  }

  return (
    <div>
      <span className="mb-2 block text-sm font-medium text-ink">Tarefas</span>
      <div className="space-y-2">
        {tarefas.map((tarefa, index) => (
          <div key={`tarefa-${index}`} className="grid gap-2 sm:grid-cols-[1fr_220px_auto]">
            <TextField
              aria-label="Descrição da tarefa"
              value={tarefa.descricao}
              disabled={disabled}
              placeholder="Descrição da tarefa"
              onChange={(event) => atualizar(index, { descricao: event.target.value })}
            />
            <select
              value={tarefa.responsavelId}
              disabled={disabled}
              onChange={(event) =>
                atualizar(index, {
                  responsavelId: event.target.value ? Number(event.target.value) : "",
                })
              }
              className="rounded-lg border border-line bg-white px-3 py-2 text-sm disabled:bg-bg"
            >
              <option value="">Responsável</option>
              {opcoes.map((opcao) => (
                <option key={opcao.id} value={opcao.id}>
                  {opcao.nome}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={disabled}
              className="rounded-lg border border-line px-3 text-sm text-muted hover:bg-bg disabled:opacity-40"
              onClick={() => onChange(tarefas.filter((_, i) => i !== index))}
              aria-label="Remover tarefa"
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <Button
        variant="ghost"
        className="mt-2 px-0"
        disabled={disabled}
        onClick={() => onChange([...tarefas, { descricao: "", responsavelId: "" }])}
      >
        + Adicionar Nova Tarefa
      </Button>
    </div>
  );
}

export function tarefasParaEnvio(tarefas: TarefaFormItem[]): TarefaPayload[] {
  return tarefas
    .filter((tarefa) => tarefa.descricao.trim() && typeof tarefa.responsavelId === "number")
    .map((tarefa) => ({
      descricao: tarefa.descricao.trim(),
      usuarioId: tarefa.responsavelId as number,
    }));
}
