
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        email: string;
        sessionId: string;
        role: "USER" | "ADMIN";
      };

      apiKeyAuth?: {
        userId: string;
        apiKeyId: string;
      };
    }
  }
}

export { };
