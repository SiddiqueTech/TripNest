function getErrorResponse(err) {
  if (err.name === "ZodError") {
    return {
      status: 400,
      body: {
        ok: false,
        message: "Request validation failed.",
        errors: err.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
    };
  }

  if (err.name === "ValidationError") {
    return {
      status: 400,
      body: { ok: false, message: "Request validation failed." },
    };
  }

  if (err.code === 11000) {
    return {
      status: 409,
      body: { ok: false, message: "A record with the provided unique value already exists." },
    };
  }

  const status = Number(err.statusCode || err.status);
  if (status >= 400 && status < 500) {
    return {
      status,
      body: {
        ok: false,
        message: err.message || "Request failed.",
        ...(err.details ? { errors: err.details } : {}),
      },
    };
  }

  return {
    status: 500,
    body: { ok: false, message: "Internal server error." },
  };
}

/**
 * Handles requests to unmatched API routes.
 */
export function notFound(_req, res) {
  res.status(404).json({
    ok: false,
    message: "Route not found.",
  });
}

/**
 * Formats uncaught errors into consistent JSON responses.
 */
export function errorHandler(err, _req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const response = getErrorResponse(err);
  if (response.status === 500) {
    console.error("API request failed:", err);
  }
  return res.status(response.status).json(response.body);
}
