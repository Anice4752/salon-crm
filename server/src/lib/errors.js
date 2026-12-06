export class HttpError extends Error {
  constructor(status, message, code, details) {
    super(message);
    this.status = status;
    this.code = code || 'ERROR';
    this.details = details;
  }
}
export const badRequest = (msg, details) => new HttpError(400, msg, 'BAD_REQUEST', details);
export const unauthorized = (msg = 'กรุณาเข้าสู่ระบบ') => new HttpError(401, msg, 'UNAUTHORIZED');
export const forbidden = (msg = 'ไม่มีสิทธิ์เข้าถึง') => new HttpError(403, msg, 'FORBIDDEN');
export const notFound = (msg = 'ไม่พบข้อมูล') => new HttpError(404, msg, 'NOT_FOUND');
export const conflict = (msg, code = 'CONFLICT', details) => new HttpError(409, msg, code, details);

/** ห่อ async handler ให้ error ไหลไป error middleware */
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
