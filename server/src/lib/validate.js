import { badRequest } from './errors.js';

export const parse = (schema, data) => {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw badRequest('ข้อมูลไม่ถูกต้อง', r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
  }
  return r.data;
};
