const authService = require('../services/authService');
const AppError = require('../helpers/AppError');
const { requireStringFields, validatePassword } = require('../helpers/validators');

async function login(req, res) {
  const { username } = requireStringFields(req.body, ['username']);
  const { password } = requireStringFields(req.body, ['password'], { trim: false });
  const result = await authService.login(username, password);
  res.json({ data: result });
}

async function changePassword(req, res) {
  const { current_password, new_password } = requireStringFields(
    req.body,
    ['current_password', 'new_password'],
    { trim: false },
  );
  validatePassword(new_password);
  if (new_password === current_password) {
    throw new AppError('New password must be different from current password', 400);
  }
  const result = await authService.changePassword(req.user.id, current_password, new_password);
  res.json({ data: { message: 'Password changed successfully', token: result.token } });
}

async function me(req, res) {
  const user = await authService.getProfile(req.user.id);
  res.json({ data: user });
}

module.exports = { login, changePassword, me };
