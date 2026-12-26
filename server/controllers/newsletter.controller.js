import { Subscriber } from "../models/Subscriber.js";

export async function subscribeToNewsletter(req, res) {
  const { email } = req.body;
  let subscriber;
  try {
    subscriber = await Subscriber.findOneAndUpdate(
      { email },
      {
        $set: { status: "subscribed" },
        $setOnInsert: { email },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
    subscriber = await Subscriber.findOneAndUpdate(
      { email },
      { $set: { status: "subscribed" } },
      { new: true, runValidators: true }
    );
    if (!subscriber) throw error;
  }

  res.status(200).json({
    ok: true,
    message: "Your newsletter subscription is active.",
    data: { id: String(subscriber._id), email: subscriber.email, status: subscriber.status },
  });
}

export async function unsubscribeFromNewsletter(_req, res) {
  // Do not access subscriber records until a verified unsubscribe token is supported.
  return res.status(503).json({
    ok: false,
    message: "Verified newsletter unsubscribe is temporarily unavailable. Please try again later.",
  });
}
