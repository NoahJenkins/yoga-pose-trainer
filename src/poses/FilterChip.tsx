export function FilterChip({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" className="chip chip-filter" aria-pressed={selected} onClick={onClick}>
      {label}
    </button>
  );
}
