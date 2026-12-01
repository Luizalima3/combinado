import { Button } from "../ui/Button";

interface CombinadoPagerProps {
  pagina: number;
  totalPaginas: number;
  total: number;
  onChange: (pagina: number) => void;
}

export function CombinadoPager({ pagina, totalPaginas, total, onChange }: CombinadoPagerProps) {
  if (total === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted">
        Página {pagina} de {totalPaginas} · {total} registro{total === 1 ? "" : "s"}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={pagina <= 1} onClick={() => onChange(pagina - 1)}>
          Anterior
        </Button>
        <Button
          variant="secondary"
          disabled={pagina >= totalPaginas}
          onClick={() => onChange(pagina + 1)}
        >
          Próxima
        </Button>
      </div>
    </div>
  );
}
