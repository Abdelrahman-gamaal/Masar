import AppError from '../utils/AppError.js';

// Each feature supplies strict Zod schemas for body, params or query as needed.
// Controllers consume req.validated so query/params need not be mutated.
export default function validate(schemas) {
  return (req, res, next) => {
    const validated = {};
    const details = [];

    for (const [key, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[key]);
      if (result.success) {
        validated[key] = result.data;
      } else {
        for (const issue of result.error.issues) {
          details.push({
            field: [key, ...issue.path].join('.'),
            message: issue.message
          });
        }
      }
    }

    if (details.length) {
      return next(new AppError('Invalid request data', 400, 'VALIDATION_ERROR', details));
    }
    req.validated = validated;
    next();
  };
};
