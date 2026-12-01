import { CATEGORIA_LABELS, type CategoriaCombinado } from "../../types/combinado";
import type { FiltroCombinados, OrdenacaoLista, StatusFiltro } from "../../utils/combinadoQuery";
import { filtrosAtivos } from "../../utils/combinadoQuery";
import { Button } from "../ui/Button";

const STATUS: Array<{ id: StatusFiltro; label: string }> = [
  { id: "PENDENTES", label: "Pendentes" },
  { id: "ACEITOS", label: "Aceitos" },
  { id: "RECUSADOS", label: "Recusados" },
  { id: "CONCLUIDOS", label: "Concluídos" },
];

interface CombinadoFiltersProps {
  value: FiltroCombinados;
  onChange: (next: FiltroCombinados) => void;
  onClear: () => void;
}

export function CombinadoFilters({ value, onChange, onClear }: CombinadoFiltersProps) {
  const categorias = Object.entries(CATEGORIA_LABELS) as Array<[CategoriaCombinado, string]>;
  const ativos = filtrosAtivos(value);

  return (
    <div className="mb-5 space-y-4 rounded-2xl border border-line bg-card p-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="relative min-w-[220px] flex-1 text-sm font-medium text-ink">
          Buscar por título
          <span className="pointer-events-none absolute bottom-2.5 left-3 text-muted" aria-hidden>
            ⌕
          </span>
          <input
            type="search"
            value={value.titulo}
            onChange={(event) => onChange({ ...value, titulo: event.target.value })}
            placeholder="Digite o título"
            className="mt-1 w-full rounded-lg border border-line py-2 pl-9 pr-16 text-sm outline-none focus:border-primary"
          />
          {value.titulo ? (
            <button
              type="button"
              className="absolute bottom-2 right-2 text-xs font-semibold text-primary"
              onClick={() => onChange({ ...value, titulo: "" })}
            >
              Limpar
            </button>
          ) : null}
        </label>
        <label className="text-sm font-medium text-ink">
          Ordenar por
          <select
            className="mt-1 block rounded-lg border border-line bg-card px-3 py-2 text-sm"
            value={value.ordenacao}
            onChange={(event) =>
              onChange({ ...value, ordenacao: event.target.value as OrdenacaoLista })
            }
          >
            <option value="criadoEm,desc">Data de criação (mais recentes)</option>
            <option value="criadoEm,asc">Data de criação (mais antigos)</option>
            <option value="dataPrazo,asc">Prazo (mais próximos)</option>
            <option value="dataPrazo,desc">Prazo (mais distantes)</option>
            <option value="status,asc">Status</option>
          </select>
        </label>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Categoria</p>
        <div className="flex flex-wrap gap-2">
          <Chip
            active={value.categoria === ""}
            onClick={() => onChange({ ...value, categoria: "" })}
          >
            Todas as categorias
          </Chip>
          {categorias.map(([id, label]) => (
            <Chip
              key={id}
              active={value.categoria === id}
              onClick={() => onChange({ ...value, categoria: id })}
            >
              {label}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Status</p>
        <div className="flex flex-wrap gap-2">
          {STATUS.map((item) => (
            <Chip
              key={item.id}
              active={value.status === item.id}
              onClick={() =>
                onChange({ ...value, status: value.status === item.id ? "" : item.id })
              }
            >
              {item.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium text-ink">
          Período inicial
          <input
            type="date"
            value={value.dataInicio}
            max={value.dataFim || undefined}
            onChange={(event) => onChange({ ...value, dataInicio: event.target.value })}
            className="mt-1 block rounded-lg border border-line px-3 py-2 text-sm"
          />
        </label>
        <label className="text-sm font-medium text-ink">
          Período final
          <input
            type="date"
            value={value.dataFim}
            min={value.dataInicio || undefined}
            onChange={(event) => onChange({ ...value, dataFim: event.target.value })}
            className="mt-1 block rounded-lg border border-line px-3 py-2 text-sm"
          />
        </label>
        {ativos ? (
          <Button variant="secondary" onClick={onClear}>
            Limpar filtros
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
        active ? "border-primary bg-primary text-white" : "border-line bg-bg text-ink hover:border-primary"
      }`}
    >
      {children}
    </button>
  );
}
