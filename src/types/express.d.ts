import type { JwtPayload } from "../shared/utils/jwt.util.js";

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export {};