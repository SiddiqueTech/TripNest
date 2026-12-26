import { ContactMessage } from "../models/ContactMessage.js";

export async function createContactMessage(req, res) {
  await ContactMessage.create({
    name: req.body.name,
    email: req.body.email,
    subject: req.body.subject,
    message: req.body.message,
  });
  res.status(201).json({
    ok: true,
    message: "Your message has been received. Thank you for contacting us.",
  });
}
