export default function PageHeader({ title, sub, children }) {
  return (
    <div className="flex justify-between items-start sm:items-end gap-4 flex-wrap border-b border-rule pb-4">
      <div className="min-w-0">
        <h1>{title}</h1>
        {sub && <p className="text-muted">{sub}</p>}
      </div>
      {children}
    </div>
  );
}
