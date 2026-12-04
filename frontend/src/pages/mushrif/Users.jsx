import { useState } from 'react';
import * as halaqatService from '../../api/halaqatService.js';
import * as studentService from '../../api/studentService.js';
import * as teacherService from '../../api/teacherService.js';
import { api } from '../../api/client.js';
import Async from '../../components/common/Async.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Field from '../../components/common/Field.jsx';
import Modal from '../../components/common/Modal.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import Seg from '../../components/common/Seg.jsx';
import useAsync from '../../components/common/useAsync.js';

function defaultPasswordFor(user) {
  if (!user.date_of_birth) return '—';
  const iso = String(user.date_of_birth).slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(user.date_of_birth);
  if (isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export default function Users() {
  const [tab, setTab] = useState('teachers');
  const st = useAsync(() => (tab === 'teachers' ? teacherService.list() : studentService.list()), [tab]);
  const [adding, setAdding] = useState(false);
  const [creds, setCreds] = useState(null);
  const [error, setError] = useState('');

  const toggle = async (u) => {
    setError('');
    try { await (tab === 'teachers' ? teacherService : studentService).setActive(u.id, !u.active); st.reload(); } catch (e) { setError(e.message); }
  };
  const resetPwd = async (u) => {
    setError('');
    try {
      const result = await api.post(`/users/${u.id}/reset-password`);
      setCreds({ username: result.user?.username || u.username, password: result.default_password, hint: 'تم إعادة تعيين كلمة المرور. سلّم البيانات الجديدة للمستخدم.' });
      st.reload();
    } catch (e) { setError(e.message); }
  };

  const columns = [
    { label: 'الاسم', render: (u) => u.name || u.full_name },
    { label: 'اسم المستخدم', render: (u) => <code dir="ltr" className="break-all">{u.username || '—'}</code> },
    { label: tab === 'teachers' ? 'الحلقات' : 'الحلقة', render: (u) => (tab === 'teachers' ? (u.halaqat || []).join('، ') || '—' : u.halaqaName || 'غير مسجّل') },
    { label: 'كلمة المرور', render: (u) => u.must_change_password
      ? <code dir="ltr" className="text-muted text-sm">{defaultPasswordFor(u)}</code>
      : <span className="inline-block px-2 rounded-pill text-[0.8125rem] font-medium bg-success-soft text-success">تم التغيير</span>
    },
    { label: 'الحالة', render: (u) => <span className={`inline-block px-2 rounded-pill text-[0.8125rem] font-medium ${u.active ? 'bg-success-soft text-success' : 'bg-paper-sunken text-muted'}`}>{u.active ? 'نشط' : 'معطّل'}</span> },
    { label: 'إجراءات', render: (u) => (
      <div className="flex flex-wrap gap-4 items-end">
        <button type="button" className="btn btn-sm" onClick={() => toggle(u)}>{u.active ? 'تعطيل' : 'تفعيل'}</button>
        <button type="button" className="btn btn-sm" onClick={() => resetPwd(u)}>إعادة كلمة المرور</button>
      </div>
    ) },
  ];

  return (
    <div className="grid gap-6 items-start mb-8">
      <PageHeader title="إدارة المستخدمين">
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>{tab === 'teachers' ? 'إضافة معلّم' : 'إضافة طالب'}</button>
      </PageHeader>
      <Seg label="نوع المستخدم" value={tab} onChange={setTab} options={[['teachers', 'المعلمون'], ['students', 'الطلاب وأولياء الأمور']]} />
      {error && <p className="text-danger bg-danger-soft border border-danger rounded-pill py-2 px-3 font-medium" role="alert">{error}</p>}
      <Async state={st}>{(rows) => <div className="bg-paper-elevated border border-rule rounded-card p-4 overflow-x-auto"><DataTable rows={rows} columns={columns} empty="لا يوجد مستخدمون" /></div>}</Async>
      {adding && <AddUser kind={tab} onClose={() => setAdding(false)} onCreated={(c) => { setAdding(false); setCreds(c); st.reload(); }} />}
      {creds && (
        <Modal title="بيانات الدخول" onClose={() => setCreds(null)} actions={<button type="button" className="btn btn-primary" onClick={() => setCreds(null)}>تم</button>}>
          <p className="text-muted text-sm">{creds.hint || 'تُعرض مرة واحدة فقط. سلّمها للمستخدم.'}</p>
          <p>اسم المستخدم: <code dir="ltr" className="break-all">{creds.username}</code></p>
          <p>كلمة المرور المؤقتة: <code dir="ltr" className="break-all">{creds.password}</code></p>
          <p className="text-muted text-sm mt-2">كلمة المرور المؤقتة هي تاريخ الميلاد بصيغة DD-MM-YYYY</p>
          <p className="text-muted text-sm">سيُطلب من المستخدم تغيير كلمة المرور عند أول تسجيل دخول.</p>
        </Modal>
      )}
    </div>
  );
}

function AddUser({ kind, onClose, onCreated }) {
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [halaqaId, setHalaqaId] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [busy, setBusy] = useState(false);
  const halaqat = useAsync(() => (kind === 'students' ? halaqatService.list() : Promise.resolve([])), [kind]);
  async function submit(e) {
    e.preventDefault();
    const errs = {};
    if (!name.trim()) errs.name = 'الاسم مطلوب';
    if (!dob) errs.dob = 'تاريخ الميلاد مطلوب';
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) errs.dob = 'صيغة تاريخ الميلاد غير صالحة';
    setFieldErrors(errs);
    setApiError('');
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const res = kind === 'teachers'
        ? await teacherService.create({ name: name.trim(), date_of_birth: dob })
        : await studentService.create({ name: name.trim(), halaqaId, date_of_birth: dob });
      onCreated({ username: res.credentials.username, password: res.credentials.password, hint: 'تُعرض مرة واحدة فقط. سلّمها للمستخدم.' });
    } catch (x) {
      if (x.credentials) {
        onCreated({
          username: x.credentials.username,
          password: x.credentials.password,
          hint: x.message,
        });
        return;
      }
      setApiError(x.message);
      setBusy(false);
    }
  }
  return (
    <Modal title={kind === 'teachers' ? 'إضافة معلّم' : 'إضافة طالب'} onClose={() => !busy && onClose()}>
      <form className="grid gap-6 items-start" noValidate onSubmit={submit}>
        {apiError && (
          <p className="text-danger bg-danger-soft border border-danger rounded-pill py-2 px-3 text-sm font-medium" role="alert">
            {apiError}
          </p>
        )}
        <Field
          id="user-name"
          label="الاسم الكامل"
          value={name}
          error={fieldErrors.name}
          onChange={(e) => {
            setName(e.target.value);
            if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: '' }));
          }}
        />
        <Field
          type="date"
          id="user-dob"
          label="تاريخ الميلاد (كلمة المرور المؤقتة)"
          value={dob}
          error={fieldErrors.dob}
          required
          onChange={(e) => {
            setDob(e.target.value);
            if (fieldErrors.dob) setFieldErrors((p) => ({ ...p, dob: '' }));
          }}
        />
        {kind === 'students' && (
          <Field
            as="select"
            id="user-halaqa"
            label="الحلقة (اختياري)"
            value={halaqaId}
            disabled={halaqat.loading}
            error={halaqat.error ? 'تعذّر تحميل قائمة الحلقات' : ''}
            onChange={(e) => setHalaqaId(e.target.value)}
          >
            <option value="">{halaqat.loading ? 'جارٍ تحميل الحلقات…' : 'بدون حلقة'}</option>
            {(halaqat.data || []).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </Field>
        )}
        <div className="flex flex-wrap gap-4 items-end">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'جارٍ الإنشاء…' : 'إنشاء الحساب'}</button>
          <button type="button" className="btn" disabled={busy} onClick={onClose}>إلغاء</button>
        </div>
      </form>
    </Modal>
  );
}
