import DataTable from '../common/DataTable.jsx';
import { fmtDate, TYPE } from '../common/format.js';
import { getSurah } from '../../api/data/quran.js';

export default function RecordList({ records, showStudent = false, showHalaqa = false, onDelete, empty = 'لا توجد سجلات' }) {
  const columns = [
    { label: 'التاريخ', render: (r) => fmtDate(r.date) },
    showStudent && { label: 'الطالب', render: (r) => r.studentName || r.student_name },
    showHalaqa && { label: 'الحلقة', render: (r) => r.halaqaName || r.halaqa_name },
    { label: 'النشاط', render: (r) => (
      <span className={`inline-block px-2 rounded-pill text-[0.8125rem] font-medium ${r.type === 'hifz' || r.type === 'memorization' ? 'bg-accent text-accent-ink' : 'bg-paper-sunken text-muted'}`}>
        {TYPE[r.type] || r.type}
      </span>
    )},
    { label: 'السورة', render: (r) => <span className="font-quran text-[1.1em]">{getSurah(r.surah || r.surah_number)?.name || `سورة ${r.surah || r.surah_number}`}</span> },
    { label: 'الآيات', render: (r) => `${r.fromAyah || r.from_ayah} - ${r.toAyah || r.to_ayah}` },
    { label: 'ملاحظات', render: (r) => r.remarks || r.notes || '—' },
    onDelete && { label: '', render: (r) => <button type="button" className="btn btn-sm" onClick={() => onDelete(r)}>حذف</button> },
  ].filter(Boolean);
  return <DataTable columns={columns} rows={records} empty={empty} />;
}
