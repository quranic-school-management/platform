const halaqaService = require("../services/halaqaService");
const AppError = require("../helpers/AppError");
const {
  assertObjectBody,
  requireStringFields,
  requireNonEmptyString,
  requireUUID,
  parsePagination,
} = require("../helpers/validators");
const { ROLES } = require("../config/constants");
const { assertCanAccessHalaqa } = require("../helpers/accessControl");

async function create(req, res) {
  const { name } = requireStringFields(req.body, ["name"]);
  let description = null;
  if (req.body.description !== undefined && req.body.description !== null) {
    if (typeof req.body.description !== "string") {
      throw new AppError("description must be a string", 400);
    }
    description = req.body.description.trim() || null;
  }

  const halaqa = await halaqaService.createHalaqa({
    name,
    description,
    created_by: req.user.id,
  });
  res.status(201).json({ data: halaqa });
}

async function list(req, res) {
  const { search } = req.query;
  const trimmedSearch = typeof search === "string" && search.trim() ? search.trim() : undefined;
  const { page, limit } = parsePagination(req.query);
  const role = req.user.role;

  let result;
  if (role === ROLES.MUSHRIF) {
    result = await halaqaService.listHalaqat({
      search: trimmedSearch,
      page,
      limit,
    });
  } else if (role === ROLES.TEACHER) {
    result = await halaqaService.listHalaqatForTeacher(req.user.id, {
      search: trimmedSearch,
      page,
      limit,
    });
  } else {
    // Student
    result = await halaqaService.listHalaqatForStudent(req.user.id, {
      search: trimmedSearch,
      page,
      limit,
    });
  }

  res.json({ data: result });
}

async function getById(req, res) {
  requireUUID(req.params.id, "id");
  await assertCanAccessHalaqa(req.user, req.params.id);
  const halaqa = await halaqaService.getHalaqaDetails(req.params.id);
  res.json({ data: halaqa });
}

async function update(req, res) {
  requireUUID(req.params.id, "id");
  assertObjectBody(req.body);
  const { name, description } = req.body;
  const payload = {};

  if (name !== undefined) {
    payload.name = requireNonEmptyString(name, "name");
  }
  if (description !== undefined) {
    if (description === null) {
      payload.description = null;
    } else if (typeof description === "string") {
      payload.description = description.trim() || null;
    } else {
      throw new AppError("description must be a string or null", 400);
    }
  }

  const halaqa = await halaqaService.updateHalaqa(req.params.id, payload);
  res.json({ data: halaqa });
}

async function remove(req, res) {
  requireUUID(req.params.id, "id");
  const result = await halaqaService.deleteHalaqa(req.params.id);
  res.json({ data: { message: "Halaqa deleted", ...result } });
}

module.exports = { create, list, getById, update, remove };
