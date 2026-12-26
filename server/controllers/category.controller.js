import { Category } from "../models/Category.js";
import { toPublicCategory } from "../utils/publicCatalog.js";

export async function listCategories(_req, res) {
  const categories = await Category.aggregate([
    { $match: { active: true } },
    { $sort: { name: 1, _id: 1 } },
    { $project: { _id: 1, name: 1, slug: 1 } },
  ]);
  res.status(200).json({
    ok: true,
    data: categories.map(toPublicCategory),
  });
}
