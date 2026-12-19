// Quran metadata: the 114 surahs (Arabic names) and their ayah counts (6,236 ayat in total).
const RAW = "الفاتحة:7|البقرة:286|آل عمران:200|النساء:176|المائدة:120|الأنعام:165|الأعراف:206|الأنفال:75|التوبة:129|يونس:109|هود:123|يوسف:111|الرعد:43|إبراهيم:52|الحجر:99|النحل:128|الإسراء:111|الكهف:110|مريم:98|طه:135|الأنبياء:112|الحج:78|المؤمنون:118|النور:64|الفرقان:77|الشعراء:227|النمل:93|القصص:88|العنكبوت:69|الروم:60|لقمان:34|السجدة:30|الأحزاب:73|سبأ:54|فاطر:45|يس:83|الصافات:182|ص:88|الزمر:75|غافر:85|فصلت:54|الشورى:53|الزخرف:89|الدخان:59|الجاثية:37|الأحقاف:35|محمد:38|الفتح:29|الحجرات:18|ق:45|الذاريات:60|الطور:49|النجم:62|القمر:55|الرحمن:78|الواقعة:96|الحديد:29|المجادلة:22|الحشر:24|الممتحنة:13|الصف:14|الجمعة:11|المنافقون:11|التغابن:18|الطلاق:12|التحريم:12|الملك:30|القلم:52|الحاقة:52|المعارج:44|نوح:28|الجن:28|المزمل:20|المدثر:56|القيامة:40|الإنسان:31|المرسلات:50|النبأ:40|النازعات:46|عبس:42|التكوير:29|الانفطار:19|المطففين:36|الانشقاق:25|البروج:22|الطارق:17|الأعلى:19|الغاشية:26|الفجر:30|البلد:20|الشمس:15|الليل:21|الضحى:11|الشرح:8|التين:8|العلق:19|القدر:5|البينة:8|الزلزلة:8|العاديات:11|القارعة:11|التكاثر:8|العصر:3|الهمزة:9|الفيل:5|قريش:4|الماعون:7|الكوثر:3|الكافرون:6|النصر:3|المسد:5|الإخلاص:4|الفلق:5|الناس:6";

export const SURAHS = RAW.split('|').map((x, i) => {
  const [name, ayat] = x.split(':');
  return { number: i + 1, name, ayat: Number(ayat) };
});
export const TOTAL_AYAT = SURAHS.reduce((t, s) => t + s.ayat, 0);
export const getSurah = (n) => SURAHS[Number(n) - 1];

/** Returns an Arabic error message, or null when the surah/ayah range is valid. */
export function validateRange(surah, from, to) {
  const s = getSurah(surah);
  if (!s) return 'اختر السورة';
  const a = Number(from);
  const b = Number(to);
  if (from === '' || to === '' || from == null || to == null || !Number.isInteger(a) || !Number.isInteger(b)) return 'أدخل رقم آية البداية وآية النهاية';
  if (a < 1) return 'رقم الآية يبدأ من 1';
  if (b < a) return 'آية النهاية يجب ألا تسبق آية البداية';
  if (b > s.ayat) return `عدد آيات سورة ${s.name} هو ${s.ayat}`;
  return null;
}

/** Number of distinct ayat covered by a list of [from, to] ranges of one surah. */
export function unionLength(ranges) {
  const sorted = [...ranges].sort((x, y) => x[0] - y[0]);
  let total = 0;
  let end = 0;
  for (const [a, b] of sorted) {
    const start = Math.max(a, end + 1);
    if (b >= start) total += b - start + 1;
    end = Math.max(end, b);
  }
  return total;
}
