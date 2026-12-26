export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const URL_HTTP_REGEX = /^https?:\/\//;
export const PHONE_REGEX = /^[+0-9\s-]{7,20}$/;

export function isValidIsoDate(value) {
  return DATE_ISO_REGEX.test(value) && !Number.isNaN(Date.parse(value));
}

/**
 * Normalizes Mongoose JSON output to expose `id` (matching existing frontend usage)
 * and strip internal or sensitive fields.
 */
export const baseSchemaOptions = {
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform(_doc, ret) {
      ret.id = String(ret._id);
      delete ret._id;
      delete ret.passwordHash;
      delete ret.codeHash;
      return ret;
    },
  },
  toObject: {
    virtuals: true,
    versionKey: false,
  },
};
