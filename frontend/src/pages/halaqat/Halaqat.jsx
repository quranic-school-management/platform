import { useState } from 'react';
import { Link } from 'react-router-dom';
import * as halaqatService from '../../api/halaqatService.js';
import Async from '../../components/common/Async.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Modal from '../../components/common/Modal.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import useAsync from '../../components/common/useAsync.js';

export default function Halaqat() {
  const st = useAsync(() => halaqatService.list());
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [delError, setDelError] = useState('');
  const confirm = async () => {
    setDelError('');
    setBusy(true);
    try { await halaqatService.remove(del.id); setDel(null); st.reload(); } catch (e) { setDelError(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-6 items-start mb-8">
      <PageHeader title="إدارة الحلقات"><Link className="btn btn-primary no-underline grid place-items-center" to="/mushrif/halaqat/new">حلقة جديدة</Link></PageHeader>
      {error && <p className="text-danger bg-danger-soft border border-danger rounded-pill py-2 px-3 font-medium" role="alert">{error}</p>}
      <Async state={st}>
        {(rows) => (
          <div className="bg-paper-elevated border border-rule rounded-card p-4 overflow-x-auto">
            <DataTable rows={rows} empty="لا توجد حلقات بعد. أنشئ أول حلقة." columns={[
              { label: 'الحلقة', render: (h) => <Link className="underline" to={`/mushrif/halaqat/${h.id}`}>{h.name}</Link> },
              { label: 'المعلّمون', render: (h) => (h.teachers || []).map((t) => t.name || t.full_name).join('، ') || 'غير معيّن' },
              { label: 'الطلاب', render: (h) => h.studentCount ?? h.student_count ?? 0 },
              { label: 'إجراءات', render: (h) => (
                <div className="flex flex-wrap gap-4 items-end">
                  <Link className="btn btn-sm no-underline grid place-items-center" to={`/mushrif/halaqat/${h.id}/edit`}>تعديل</Link>
                  <button type="button" className="btn btn-sm" onClick={() => { setError(''); setDelError(''); setDel(h); }}>حذف</button>
                </div>
              ) },
            ]} />
          </div>
        )}
      </Async>
      {del && (
        <Modal title="حذف الحلقة؟" onClose={() => !busy && setDel(null)}
          actions={<><button type="button" className="btn btn-primary" disabled={busy} onClick={confirm}>{busy ? 'جارٍ الحذف…' : 'تأكيد الحذف'}</button><button type="button" className="btn" disabled={busy} onClick={() => setDel(null)}>إلغاء</button></>}>
          {delError && <p className="text-danger bg-danger-soft border border-danger rounded-pill py-2 px-3 font-medium" role="alert">{delError}</p>}
          <p>سيتم حذف «{del.name}» وإلغاء ارتباط طلابها ومعلّميها بها. تبقى سجلات الجلسات السابقة محفوظة.</p>
        </Modal>
      )}
    </div>
  );
}
