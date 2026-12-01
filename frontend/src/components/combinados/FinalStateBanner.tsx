import type { StatusCombinado } from "../../types/combinado";

export function FinalStateBanner({ status }: { status: StatusCombinado }) {
  if (status !== "CONCLUIDO" && status !== "CANCELADO") return null;
  const concluido = status === "CONCLUIDO";
  return (
    <div
      className={`pointer-events-none absolute right-6 top-16 rotate-[-12deg] rounded-xl border-4 px-4 py-2 text-2xl font-black uppercase tracking-widest ${
        concluido ? "border-mint text-mint/80" : "border-danger text-danger/80"
      }`}
      aria-hidden
    >
      {concluido ? "Concluído" : "Cancelado"}
    </div>
  );
}
