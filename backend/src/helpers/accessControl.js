const AppError = require('./AppError');
const { ROLES } = require('../config/constants');
const {
  isTeacherAssigned,
  isStudentEnrolled,
  teacherHasStudent,
} = require('../services/enrollmentService');
const { getHalaqaById } = require('../services/halaqaService');

function deny() {
  throw new AppError('غير مصرّح بالوصول', 403);
}

/**
 * Mushrif: any halaqa.
 * Teacher: assigned to the halaqa.
 * Student: enrolled in the halaqa.
 */
async function assertCanAccessHalaqa(user, halaqaId) {
  await getHalaqaById(halaqaId);
  if (user.role === ROLES.MUSHRIF) return;
  if (user.role === ROLES.TEACHER) {
    if (!(await isTeacherAssigned(halaqaId, user.id))) deny();
    return;
  }
  if (user.role === ROLES.STUDENT) {
    if (!(await isStudentEnrolled(halaqaId, user.id))) deny();
    return;
  }
  deny();
}

/**
 * Read access to a session: Mushrif, or a teacher assigned to its halaqa.
 */
async function assertCanAccessSession(user, session) {
  if (user.role === ROLES.MUSHRIF) return;
  if (user.role === ROLES.TEACHER) {
    if (!(await isTeacherAssigned(session.halaqa_id, user.id))) deny();
    return;
  }
  deny();
}

/**
 * Mutate a session or its attendance/recitation records:
 * only the teacher who started it (Mushrif may pass where the route allows it).
 */
function assertOwnsSession(user, session) {
  if (user.role === ROLES.MUSHRIF) return;
  if (user.role === ROLES.TEACHER && session.teacher_id === user.id) return;
  deny();
}

/**
 * Mushrif: any student.
 * Teacher: student enrolled in at least one of the teacher's halaqat.
 * Student: own id only.
 */
async function assertCanAccessStudent(user, studentId) {
  if (user.role === ROLES.MUSHRIF) return;
  if (user.role === ROLES.STUDENT) {
    if (user.id !== studentId) deny();
    return;
  }
  if (user.role === ROLES.TEACHER) {
    if (!(await teacherHasStudent(user.id, studentId))) deny();
    return;
  }
  deny();
}

module.exports = {
  assertCanAccessHalaqa,
  assertCanAccessSession,
  assertOwnsSession,
  assertCanAccessStudent,
};
