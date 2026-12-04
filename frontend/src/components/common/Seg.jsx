/** Segmented control. options: [[value, label], ...] */
export default function Seg({ value, onChange, options, label }) {
  return (
    <div
      className="inline-flex w-fit max-w-full overflow-x-auto [scrollbar-width:none] border border-rule rounded-pill bg-paper-elevated"
      role="group"
      aria-label={label}
    >
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`min-h-10 px-3.5 min-w-0 shrink-0 border-0 cursor-pointer transition-colors whitespace-nowrap
            ${
              value === v
                ? "bg-accent text-accent-ink font-medium"
                : "bg-transparent hover:bg-paper-sunken"
            }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
