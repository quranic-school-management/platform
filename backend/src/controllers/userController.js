const userService = require('../services/userService');
const AppError = require('../helpers/AppError');
const {
  assertObjectBody,
  requireStringFields,
  requireNonEmptyString,
  requireEnum,
  requireUUID,
  requireDate,
  parsePagination,
} = require('../helpers/validators');
const { ALL_ROLES } = require('../config/constants');

async function create(req, res) {
  const { full_name, role, date_of_birth } = requireStringFields(req.body, [
    'full_name',
    'role',
    'date_of_birth',
  ]);
  requireEnum(role, ALL_ROLES, 'role');
  requireDate(date_of_birth, 'date_of_birth');

  let username;
  if (req.body.username !== undefined && req.body.username !== null) {
    username = requireNonEmptyString(req.body.username, 'username').toLowerCase();
  }

  const result = await userService.createUser({ full_name, role, username, date_of_birth });
  res.status(201).json({ data: result });
}

async function list(req, res) {
  const { role, is_active, search } = req.query;
  if (role !== undefined && role !== '') {
    requireEnum(role, ALL_ROLES, 'role');
  }
  let activeFilter;
  if (is_active !== undefined && is_active !== '') {
    if (is_active !== 'true' && is_active !== 'false') {
      throw new AppError('Invalid is_active: must be true or false', 400);
    }
    activeFilter = is_active === 'true';
  }
  const { page, limit } = parsePagination(req.query);
  const result = await userService.listUsers({
    role: role || undefined,
    is_active: activeFilter,
    search: typeof search === 'string' && search.trim() ? search.trim() : undefined,
    page,
    limit,
  });
  res.json({ data: result });
}

async function getById(req, res) {
  requireUUID(req.params.id, 'id');
  const user = await userService.getUserById(req.params.id);
  res.json({ data: user });
}

async function update(req, res) {
  requireUUID(req.params.id, 'id');
  assertObjectBody(req.body);
  const { full_name, role, is_active, date_of_birth } = req.body;
  const payload = {};

  if (full_name !== undefined) {
    payload.full_name = requireNonEmptyString(full_name, 'full_name');
  }
  if (role !== undefined) {
    payload.role = requireEnum(role, ALL_ROLES, 'role');
  }
  if (is_active !== undefined) {
    if (typeof is_active !== 'boolean') {
      throw new AppError('is_active must be a boolean', 400);
    }
    payload.is_active = is_active;
  }
  if (date_of_birth !== undefined) {
    if (date_of_birth === null) {
      throw new AppError('date_of_birth cannot be null', 400);
    }
    payload.date_of_birth = requireDate(date_of_birth, 'date_of_birth');
  }

  if (req.params.id === req.user.id) {
    if (payload.is_active === false) {
      throw new AppError('You cannot deactivate your own account', 400);
    }
    if (payload.role !== undefined && payload.role !== req.user.role) {
      throw new AppError('You cannot change your own role', 400);
    }
  }

  const user = await userService.updateUser(req.params.id, payload);
  res.json({ data: user });
}

async function deactivate(req, res) {
  requireUUID(req.params.id, 'id');
  if (req.params.id === req.user.id) {
    throw new AppError('You cannot delete your own account', 400);
  }
  const result = await userService.deleteUser(req.params.id);
  res.json({ data: { message: 'User deleted', ...result } });
}

async function resetPassword(req, res) {
  requireUUID(req.params.id, 'id');
  const result = await userService.resetPassword(req.params.id);
  res.json({ data: result });
}

module.exports = { create, list, getById, update, deactivate, resetPassword };
