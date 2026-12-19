import { STATUS } from '../common/format.js';

/** Controlled attendance form. value: { [studentId]: 'present' | 'absent' | 'not_recorded' } */
export default function AttendanceSheet({ students, value, onChange, onSave, saving = false, disabled = false }) {
  const marked = students.filter((s) => value[s.id] && value[s.id] !== 'not_recorded').length;
  const markAll = () => onChange(Object.fromEntries(students.map((s) => [s.id, 'present'])));
  return (
    <div className="rounded-card bg-paper-elevated border border-rule shadow-card overflow-hidden">
      <div className="py-4 px-4 sm:px-6 flex justify-between items-center gap-4 flex-wrap">
        <span className="tabular-nums">سُجّل {marked} من {students.length}</span>
        {!disabled && <button type="button" className="btn btn-sm" onClick={markAll}>تحديد الكل حاضرًا</button>}
      </div>
      <div>
        {students.map((s) => (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] max-md:grid-cols-1 gap-x-4 gap-y-2 items-center py-3 px-4 sm:px-6 border-b border-rule" key={s.id}>
            <strong className="font-medium">{s.name}</strong>
            <div className="inline-flex border border-rule rounded-pill overflow-hidden bg-paper-elevated max-md:flex max-md:w-full" role="group" aria-label={`حضور ${s.name}`}>
              {Object.entries(STATUS).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  disabled={disabled}
                  aria-pressed={value[s.id] === k}
                  onClick={() => onChange({ ...value, [s.id]: k })}
                  className={`min-h-10 px-3.5 min-w-20 max-md:flex-1 max-md:min-w-0 max-md:px-2 max-md:text-sm whitespace-nowrap border-0 cursor-pointer transition-colors
                    ${value[s.id] === k ? 'bg-accent text-accent-ink font-medium' : 'hover:bg-paper-sunken'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        ))}
        {!students.length && <div className="py-4 px-4 sm:px-6 text-muted text-center">لا يوجد طلاب في هذه الحلقة</div>}
      </div>
      {!disabled && (
        <div className="py-4 px-4 sm:px-6 flex justify-between items-center gap-4 flex-wrap">
          <span className="text-muted text-sm">الطلاب غير المسجَّلين يُحتسبون غائبين عند إنهاء الجلسة.</span>
          <button type="button" className="btn btn-primary" onClick={onSave} disabled={saving}>
            {saving ? 'جارٍ الحفظ…' : 'حفظ الحضور'}
          </button>
        </div>
      )}
    </div>
  );
}
