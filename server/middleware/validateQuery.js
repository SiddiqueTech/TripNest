import { HttpError } from "../utils/httpError.js";

export function validateQuery(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(
        new HttpError(
          400,
          "Query validation failed.",
          result.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          }))
        )
      );
    }

    req.validatedQuery = result.data;
    return next();
  };
}
