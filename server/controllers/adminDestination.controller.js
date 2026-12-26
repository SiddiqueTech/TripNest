import { Destination } from "../models/Destination.js";
import { Tour } from "../models/Tour.js";
import { HttpError } from "../utils/httpError.js";
import { escapeRegex, pagination } from "../utils/publicCatalog.js";

const SORTS = {
  name: { name: 1, _id: 1 },
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
};

function destinationRecord(destination) {
  const { _id, __v, ...fields } = destination;
  return { id: String(_id), ...fields };
}

export async function listAdminDestinations(req, res) {
  const { page, limit, q, status, sort } = req.validatedQuery;
  const filter = {};
  if (status !== "all") filter.active = status === "active";
  if (q) {
    const search = { $regex: escapeRegex(q), $options: "i" };
    filter.$or = [{ name: search }, { country: search }, { slug: search }];
  }

  const [destinations, total] = await Promise.all([
    Destination.find(filter)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Destination.countDocuments(filter),
  ]);
  res.status(200).json({
    ok: true,
    data: destinations.map(destinationRecord),
    pagination: pagination(page, limit, total),
  });
}

export async function getAdminDestination(req, res) {
  const destination = await Destination.findById(req.validatedParams.id).lean();
  if (!destination) throw new HttpError(404, "Destination not found.");
  res.status(200).json({ ok: true, data: destinationRecord(destination) });
}

export async function createAdminDestination(req, res) {
  const destination = await Destination.create(req.body);
  res.status(201).json({ ok: true, data: destinationRecord(destination.toObject()) });
}

export async function updateAdminDestination(req, res) {
  const destination = await Destination.findOneAndUpdate(
    { _id: req.validatedParams.id },
    { $set: req.body },
    { new: true, runValidators: true }
  ).lean();
  if (!destination) throw new HttpError(404, "Destination not found.");
  res.status(200).json({ ok: true, data: destinationRecord(destination) });
}

export async function deleteAdminDestination(req, res) {
  const destination = await Destination.findById(req.validatedParams.id).select("_id");
  if (!destination) throw new HttpError(404, "Destination not found.");
  if (await Tour.exists({ destinationId: destination._id })) {
    throw new HttpError(409, "Destination cannot be deleted while tours reference it.");
  }

  const deleted = await Destination.deleteOne({ _id: destination._id });
  if (deleted.deletedCount !== 1) throw new HttpError(409, "Destination could not be deleted.");
  res.status(200).json({ ok: true, data: { id: String(destination._id) } });
}
