
import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;

export const hashPassword = async (
  password: string
): Promise<string> => {
  if (!password) {
    throw new Error("Password is required");
  }

  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("Password cannot exceed 72 UTF-8 bytes");
  }

  return bcrypt.hash(password, SALT_ROUNDS);
};

export const comparePassword = async (
  password: string,
  hashedPassword: string
): Promise<boolean> => {
  if (!password || !hashedPassword) {
    return false;
  }

  return bcrypt.compare(password, hashedPassword);
};
