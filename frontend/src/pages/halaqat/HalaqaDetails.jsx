import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import * as halaqatService from '../../api/halaqatService.js';
import Async from '../../components/common/Async.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Modal from '../../components/common/Modal.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import Stats from '../../components/common/Stats.jsx';
import useAsync from '../../components/common/useAsync.js';
import { fmtDate } from '../../components/common/format.js';

export default function HalaqaDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const st = useAsync(() => halaqatService.get(id), [id]);
  const [delOpen, setDelOpen] = useState(false);
  const [delBusy, setDelBusy] = useState(false);
  const [delError, setDelError] = useState('');

  const confirmDelete = async () => {
    setDelError('');
    setDelBusy(true);
    try {
      await halaqatService.remove(id);
      nav('/mushrif/halaqat', { replace: true });
    } catch (e) {
      setDelError(e.message);
      setDelBusy(false);
    }
  };

  return (
    <div className="grid gap-6 items-start mb-8">
      <Async state={st}>
        {(halaqa) => (
          <>
            <PageHeader title={halaqa.name} sub={halaqa.description || 'بدون وصف'}>
              <div className="flex flex-wrap gap-3 items-center">
                <Link className="btn btn-primary no-underline" to={`/mushrif/halaqat/${halaqa.id}/edit`}>
                  تعديل الحلقة
                </Link>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => { setDelError(''); setDelOpen(true); }}
                >
                  حذف
                </button>
                <Link className="btn no-underline" to="/mushrif/halaqat">
                  العودة إلى الحلقات
                </Link>
              </div>
            </PageHeader>

            <Stats
              items={[
                [halaqa.teachers?.length || 0, 'المعلّمون المعيّنون'],
                [halaqa.students?.length || 0, 'الطلاب المسجّلون'],
                [fmtDate(halaqa.updated_at || halaqa.created_at), 'آخر تحديث'],
              ]}
            />

            <section className="bg-paper-elevated border border-rule rounded-card p-4 grid gap-3">
              <h2>المعلّمون</h2>
              <DataTable
                rows={halaqa.teachers || []}
                empty="لا يوجد معلّمون معيّنون لهذه الحلقة."
                columns={[
                  { label: 'الاسم', render: (t) => t.name || t.full_name },
                  { label: 'اسم المستخدم', render: (t) => <code dir="ltr" className="break-all">{t.username}</code> },
                  {
                    label: 'الحالة',
                    render: (t) => (
                      <span className={`inline-block px-2 rounded-pill text-[0.8125rem] font-medium ${t.active ? 'bg-success-soft text-success' : 'bg-paper-sunken text-muted'}`}>
                        {t.active ? 'نشط' : 'معطّل'}
                      </span>
                    ),
                  },
                  { label: 'تاريخ التعيين', render: (t) => fmtDate(t.assigned_at) },
                ]}
              />
            </section>

            <section className="bg-paper-elevated border border-rule rounded-card p-4 grid gap-3">
              <h2>الطلاب</h2>
              <DataTable
                rows={halaqa.students || []}
                empty="لا يوجد طلاب مسجّلون في هذه الحلقة."
                columns={[
                  { label: 'الاسم', render: (s) => s.name || s.full_name },
                  { label: 'اسم المستخدم', render: (s) => <code dir="ltr" className="break-all">{s.username}</code> },
                  {
                    label: 'الحالة',
                    render: (s) => (
                      <span className={`inline-block px-2 rounded-pill text-[0.8125rem] font-medium ${s.active ? 'bg-success-soft text-success' : 'bg-paper-sunken text-muted'}`}>
                        {s.active ? 'نشط' : 'معطّل'}
                      </span>
                    ),
                  },
                  { label: 'تاريخ التسجيل', render: (s) => fmtDate(s.enrolled_at) },
                ]}
              />
            </section>

            {delOpen && (
              <Modal
                title="حذف الحلقة؟"
                onClose={() => !delBusy && setDelOpen(false)}
                actions={
                  <>
                    <button type="button" className="btn btn-primary" disabled={delBusy} onClick={confirmDelete}>
                      {delBusy ? 'جارٍ الحذف…' : 'تأكيد الحذف'}
                    </button>
                    <button type="button" className="btn" disabled={delBusy} onClick={() => setDelOpen(false)}>
                      إلغاء
                    </button>
                  </>
                }
              >
                {delError && (
                  <p className="text-danger bg-danger-soft border border-danger rounded-pill py-2 px-3 font-medium" role="alert">
                    {delError}
                  </p>
                )}
                <p>سيتم حذف «{halaqa.name}» وإلغاء ارتباط طلابها ومعلّميها بها. تبقى سجلات الجلسات السابقة محفوظة.</p>
              </Modal>
            )}
          </>
        )}
      </Async>
    </div>
  );
}
