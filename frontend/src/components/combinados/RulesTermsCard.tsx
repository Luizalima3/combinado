interface RulesTermsCardProps {
  regras: string[];
}

export function RulesTermsCard({ regras }: RulesTermsCardProps) {
  const itens = regras.map((item) => item.trim()).filter(Boolean);
  return (
    <section className="mt-6 rounded-2xl border border-primary/20 bg-primary-soft/40 p-4">
      <h2 className="text-sm font-semibold text-ink">Regras e termos</h2>
      {itens.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink">
          {itens.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">Sem regras adicionais</p>
      )}
    </section>
  );
}
