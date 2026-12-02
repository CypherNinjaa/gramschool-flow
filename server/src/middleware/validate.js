/**
 * Create an Express middleware that validates req.body, req.query, and/or req.params with Zod.
 * Parsed results are attached to `req.validated`.
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
export function validate(schemas) {
  return (req, res, next) => {
    req.validated = req.validated || {};

    for (const part of ['params', 'query', 'body']) {
      const schema = schemas[part];
      if (!schema) continue;

      const parsed = schema.safeParse(req[part]);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Validation failed',
          location: part,
          details: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
          message: {
            en: 'Please check the submitted fields and try again.',
            hi: 'कृपया दर्ज किए गए विवरण जाँचें और पुनः प्रयास करें।',
          },
        });
      }

      req.validated[part] = parsed.data;
      if (part === 'body') {
        req.body = parsed.data;
      }
    }

    return next();
  };
}
