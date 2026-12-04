const AppError = require('../helpers/AppError');

const UNIQUE_CONSTRAINT_MESSAGES = {
  halaqat_name_unique_active: 'Halaqa name already exists',
  users_username_unique: 'Username is already taken',
  halaqa_teachers_unique_active: 'Teacher is already assigned to this halaqa',
  halaqa_students_unique_active: 'Student is already enrolled in this halaqa',
};

function mapDatabaseError(err) {
  if (!err || !err.code) return null;
  if (err.code === '23505') {
    const message = UNIQUE_CONSTRAINT_MESSAGES[err.constraint] || 'Resource already exists';
    return { statusCode: 409, message };
  }
  if (err.code === '22P02') {
    return { statusCode: 400, message: 'Invalid input format' };
  }
  if (err.code === '23503') {
    return { statusCode: 409, message: 'Operation conflicts with referenced records' };
  }
  if (err.code === '23514') {
    return { statusCode: 400, message: 'Invalid field value' };
  }
  return null;
}

// eslint-disable-next-line no-unused-vars
module.exports = (err, _req, res, _next) => {
  const isOperational = err instanceof AppError;
  const dbMapped = isOperational ? null : mapDatabaseError(err);
  const statusCode = dbMapped
    ? dbMapped.statusCode
    : err.statusCode || err.status || 500;
  const message = dbMapped
    ? dbMapped.message
    : isOperational || statusCode < 500
      ? err.message
      : 'Internal Server Error';

  // Log unexpected errors with full stack
  if (!isOperational && !dbMapped && statusCode >= 500) {
    console.error('Unexpected error:', err);
  }

  res.status(statusCode).json({ error: message });
};
