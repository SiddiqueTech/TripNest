import { Subscriber } from "../models/Subscriber.js";
import { HttpError } from "../utils/httpError.js";
import { escapeRegex, pagination } from "../utils/publicCatalog.js";

function subscriberRecord(subscriber) {
  return {
    id: String(subscriber._id),
    email: subscriber.email,
    status: subscriber.status,
    createdAt: subscriber.createdAt,
    updatedAt: subscriber.updatedAt,
  };
}

export async function listAdminSubscribers(req, res) {
  const { page, limit, q, status, sort } = req.validatedQuery;
  const filter = {};
  if (status) filter.status = status;
  if (q) filter.email = { $regex: escapeRegex(q), $options: "i" };
  const sorts = {
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    email: { email: 1, _id: 1 },
  };
  const [subscribers, total] = await Promise.all([
    Subscriber.find(filter)
      .select("email status createdAt updatedAt")
      .sort(sorts[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Subscriber.countDocuments(filter),
  ]);
  res.status(200).json({
    ok: true,
    data: subscribers.map(subscriberRecord),
    pagination: pagination(page, limit, total),
  });
}

export async function getAdminSubscriber(req, res) {
  const subscriber = await Subscriber.findById(req.validatedParams.id)
    .select("email status createdAt updatedAt")
    .lean();
  if (!subscriber) throw new HttpError(404, "Subscriber not found.");
  res.status(200).json({ ok: true, data: subscriberRecord(subscriber) });
}

export async function updateAdminSubscriberStatus(req, res) {
  const subscriber = await Subscriber.findByIdAndUpdate(
    req.validatedParams.id,
    { $set: { status: req.body.status } },
    { new: true, runValidators: true }
  ).select("email status createdAt updatedAt").lean();
  if (!subscriber) throw new HttpError(404, "Subscriber not found.");
  res.status(200).json({ ok: true, data: subscriberRecord(subscriber) });
}

export async function deleteAdminSubscriber(req, res) {
  const subscriber = await Subscriber.findByIdAndDelete(req.validatedParams.id).select("_id");
  if (!subscriber) throw new HttpError(404, "Subscriber not found.");
  res.status(200).json({ ok: true, data: { id: String(subscriber._id) } });
}
