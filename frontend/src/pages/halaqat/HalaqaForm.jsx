import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import * as halaqatService from '../../api/halaqatService.js';
import * as studentService from '../../api/studentService.js';
import * as teacherService from '../../api/teacherService.js';
import Async from '../../components/common/Async.jsx';
import Field from '../../components/common/Field.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import useAsync from '../../components/common/useAsync.js';

const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export default function HalaqaForm() {
  const { id } = useParams();
  const st = useAsync(() => Promise.all([teacherService.list(), studentService.list(), id ? halaqatService.get(id) : Promise.resolve(null)]), [id]);
  return (
    <div className="grid gap-6 items-start mb-8">
      <PageHeader title={id ? 'تعديل الحلقة' : 'حلقة جديدة'} />
      <Async state={st}>{([teachers, students, halaqa]) => <FormBody teachers={teachers} students={students} halaqa={halaqa} />}</Async>
    </div>
  );
}

function FormBody({ teachers, students, halaqa }) {
  const nav = useNavigate();
  const [name, setName] = useState(halaqa?.name || '');
  const [teacherIds, setTeacherIds] = useState(halaqa?.teacherIds || []);
  const [studentIds, setStudentIds] = useState(halaqa?.students ? halaqa.students.map((s) => s.id) : []);
  const [error, setError] = useState('');
  const [nameError, setNameError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!name.trim()) { setNameError('اسم الحلقة مطلوب'); return; }
    setNameError(''); setBusy(true);
    try {
      const payload = { name, teacherIds, studentIds };
      const h = halaqa ? await halaqatService.update(halaqa.id, payload) : await halaqatService.create(payload);
      nav(`/mushrif/halaqat/${h.id}`);
    } catch (x) { setError(x.message); setBusy(false); }
  }

  return (
    <form className="bg-paper-elevated border border-rule rounded-card p-4 grid gap-6 items-start" noValidate onSubmit={submit} aria-label="نموذج الحلقة">
      {error && <p className="text-danger bg-danger-soft border border-danger rounded-pill py-2 px-3 font-medium" role="alert">{error}</p>}
      <Field id="halaqa-name" label="اسم الحلقة" value={name} error={nameError} onChange={(e) => setName(e.target.value)} />
      <div>
        <h3>المعلّمون</h3>
        <p className="text-muted text-sm">يمكن تعيين أكثر من معلّم للحلقة الواحدة.</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(11rem,100%),1fr))] gap-2 mt-3">
          {teachers.filter((t) => t.active || teacherIds.includes(t.id)).map((t) => (
            <label className="flex gap-2 items-center min-h-11 px-3 border border-rule rounded-pill bg-paper-elevated cursor-pointer" key={t.id}>
              <input type="checkbox" className="w-5 h-5 accent-ink" checked={teacherIds.includes(t.id)} onChange={() => setTeacherIds(toggle(teacherIds, t.id))} />
              {t.name || t.full_name}
            </label>
          ))}
        </div>
      </div>
      <div>
        <h3>الطلاب</h3>
        <p className="text-muted text-sm">الطالب ينتمي إلى حلقة واحدة؛ اختيار طالب من حلقة أخرى ينقله إلى هذه الحلقة.</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(11rem,100%),1fr))] gap-2 mt-3">
          {students.filter((s) => s.active).map((s) => (
            <label className="flex gap-2 items-center min-h-11 px-3 border border-rule rounded-pill bg-paper-elevated cursor-pointer" key={s.id}>
              <input type="checkbox" className="w-5 h-5 accent-ink" checked={studentIds.includes(s.id)} onChange={() => setStudentIds(toggle(studentIds, s.id))} />
              {s.name || s.full_name}
            </label>
          ))}
        </div>
        <p className="tabular-nums text-muted text-sm mt-3">{studentIds.length} طلاب مختارون</p>
      </div>
      <div className="flex flex-wrap gap-4 items-end">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ الحلقة'}</button>
        <button type="button" className="btn" onClick={() => nav(-1)}>إلغاء</button>
      </div>
    </form>
  );
}
