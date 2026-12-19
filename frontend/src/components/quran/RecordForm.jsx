import { useState } from 'react';
import Field from '../common/Field.jsx';
import Seg from '../common/Seg.jsx';
import { SURAHS, getSurah, validateRange } from '../../api/data/quran.js';
import { TYPE } from '../common/format.js';

/** Memorization / revision record form. */
export default function RecordForm({ students, onSubmit }) {
  const [v, setV] = useState({ studentId: '', type: 'hifz', surah: '', fromAyah: '', toAyah: '', remarks: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [ok, setOk] = useState('');
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));
  const surah = getSurah(v.surah);

  async function submit(e) {
    e.preventDefault();
    const err = {};
    if (!v.studentId) err.studentId = 'اختر الطالب';
    const r = validateRange(v.surah, v.fromAyah, v.toAyah);
    if (r) err[v.surah ? 'range' : 'surah'] = r;
    setErrors(err); setOk(''); setFormError('');
    if (Object.keys(err).length) return;
    setBusy(true);
    try {
      await onSubmit({ ...v, surah: Number(v.surah), fromAyah: Number(v.fromAyah), toAyah: Number(v.toAyah) });
      setOk('تم حفظ السجل');
      setV((x) => ({ ...x, fromAyah: '', toAyah: '', remarks: '' }));
    } catch (x) {
      setFormError(x.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="bg-paper-elevated border border-rule rounded-card p-4 grid gap-6 items-start" noValidate onSubmit={submit} aria-label="نموذج الحفظ والمراجعة">
      <h2>تسجيل الحفظ والمراجعة</h2>
      <Seg label="نوع النشاط" value={v.type} onChange={(type) => setV((x) => ({ ...x, type }))} options={Object.entries(TYPE)} />
      <div className="flex flex-wrap gap-4 items-end">
        <Field as="select" id="rec-student" label="الطالب" value={v.studentId} onChange={set('studentId')} error={errors.studentId} className="min-w-0 flex-1 basis-40">
          <option value="">اختر الطالب</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Field>
        <Field as="select" id="rec-surah" label="السورة" value={v.surah} onChange={set('surah')} error={errors.surah} className="min-w-0 flex-1 basis-40">
          <option value="">اختر السورة</option>
          {SURAHS.map((s) => <option key={s.number} value={s.number}>{`${s.number}. ${s.name}`}</option>)}
        </Field>
      </div>
      <div className="flex flex-wrap gap-4 items-end">
        <Field id="rec-from" label="من آية" type="number" inputMode="numeric" min="1" value={v.fromAyah} onChange={set('fromAyah')} className="min-w-0 flex-1 basis-24" />
        <Field id="rec-to" label="إلى آية" type="number" inputMode="numeric" min="1" value={v.toAyah} onChange={set('toAyah')} error={errors.range} className="min-w-0 flex-1 basis-24" />
        <Field id="rec-remarks" label="ملاحظات (اختياري)" value={v.remarks} onChange={set('remarks')} maxLength={200} className="min-w-0 flex-[2_1_12rem]" />
      </div>
      {surah && <p className="text-muted text-sm">عدد آيات سورة {surah.name}: {surah.ayat}</p>}
      {formError && <p className="text-danger bg-danger-soft border border-danger rounded-pill py-2 px-3 font-medium" role="alert">{formError}</p>}
      {ok && <p className="text-success font-medium" role="status">{ok}</p>}
      <div className="flex flex-wrap gap-4 items-end">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ السجل'}</button>
      </div>
    </form>
  );
}
