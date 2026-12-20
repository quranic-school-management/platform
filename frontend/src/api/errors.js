export class ApiError extends Error {
  constructor(status, message, rawMessage = message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.rawMessage = rawMessage;
  }
}

const EXACT_TRANSLATIONS = {
  'Invalid username or password': 'اسم المستخدم أو كلمة المرور غير صحيحة',
  'Account is deactivated. Contact the Mushrif.': 'هذا الحساب معطّل. يرجى التواصل مع المشرف.',
  'You must change your default password before accessing this resource': 'يجب تغيير كلمة المرور الافتراضية قبل متابعة الاستخدام.',
  'Current password is incorrect': 'كلمة المرور الحالية غير صحيحة',
  'New password must be different from current password': 'كلمة المرور الجديدة يجب أن تكون مختلفة عن الحالية',
  'Password must be at least 8 characters': 'كلمة المرور يجب أن تكون 8 أحرف على الأقل',
  'Authentication required': 'يرجى تسجيل الدخول للمتابعة',
  'Invalid or expired token': 'انتهت جلسة الدخول. يرجى تسجيل الدخول مجدداً.',
  'Insufficient permissions': 'ليست لديك صلاحية لتنفيذ هذا الإجراء',
  'Username is already taken': 'اسم المستخدم محجوز بالفعل',
  'Username must contain only lowercase letters, digits, dots, dashes, and underscores':
    'اسم المستخدم يجب أن يحتوي على أحرف إنجليزية صغيرة وأرقام ونقطة أو شرطة فقط',
  'Halaqa name already exists': 'اسم الحلقة موجود بالفعل',
  'Halaqa not found': 'الحلقة غير موجودة',
  'User not found': 'المستخدم غير موجود',
  'Teacher not found or is not an active teacher': 'المعلّم غير موجود أو غير نشط',
  'Student not found or is not an active student': 'الطالب غير موجود أو غير نشط',
  'Teacher is already assigned to this halaqa': 'المعلّم معيّن بالفعل في هذه الحلقة',
  'Student is already enrolled in this halaqa': 'الطالب مسجّل بالفعل في هذه الحلقة',
  'Teacher assignment not found': 'تعيين المعلّم غير موجود',
  'Student enrollment not found': 'تسجيل الطالب غير موجود',
  'You cannot deactivate your own account': 'لا يمكنك تعطيل حسابك الشخصي',
  'You cannot delete your own account': 'لا يمكنك حذف حسابك الشخصي',
  'You cannot change your own role': 'لا يمكنك تغيير دورك الشخصي',
  'Cannot change role of a user with existing memberships or activity records':
    'لا يمكن تغيير دور مستخدم لديه ارتباطات أو سجلات سابقة',
  'This user has no date of birth. Set date_of_birth before resetting the password.':
    'لا يوجد تاريخ ميلاد مسجّل لهذا المستخدم لإعادة تعيين كلمة المرور.',
  'date_of_birth must be a date in YYYY-MM-DD format': 'صيغة تاريخ الميلاد غير صالحة',
  'Invalid date_of_birth': 'تاريخ الميلاد غير صالح',
  'No fields to update': 'لا توجد حقول للتحديث',
  'Route not found': 'المسار المطلوب غير موجود',
  'You are not assigned to this halaqa': 'لست معيّنًا في هذه الحلقة',
  'This halaqa already has an active session': 'توجد جلسة جارية بالفعل لهذه الحلقة',
  'Active session not found': 'لا توجد جلسة جارية',
  'Session not found': 'الجلسة غير موجودة',
  'Attendance can only be modified in an active session': 'لا يمكن تعديل الحضور إلا في جلسة جارية',
  'entries must be a non-empty array': 'يجب إرسال قائمة غير فارغة من سجلات الحضور',
  'Student attendance record not found. Is this student enrolled?': 'سجل حضور الطالب غير موجود. هل الطالب مسجّل في هذه الحلقة؟',
  'Teacher not found': 'المعلّم غير موجود',
  'Internal Server Error': 'حدث خطأ في الخادم. يرجى المحاولة لاحقاً.',
};

export function localizeErrorMessage(rawMessage, status) {
  if (!rawMessage) {
    return status === 0
      ? 'تعذّر الاتصال بالخادم. تحقق من الشبكة وحاول مجدداً.'
      : 'حدث خطأ غير متوقع';
  }
  if (EXACT_TRANSLATIONS[rawMessage]) {
    return EXACT_TRANSLATIONS[rawMessage];
  }
  if (rawMessage === 'Failed to fetch' || /NetworkError|Load failed/i.test(rawMessage)) {
    return 'تعذّر الاتصال بالخادم. تحقق من الشبكة وحاول مجدداً.';
  }
  if (rawMessage.startsWith('Invalid UUID')) {
    return 'المعرّف المطلوب غير صالح';
  }
  if (rawMessage.startsWith('Missing required field:')) {
    return 'يرجى تعبئة جميع الحقول المطلوبة';
  }
  return rawMessage;
}
