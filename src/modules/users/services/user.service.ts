
import { userRepository } from "../../users/repositories/user.repository.js";
import { hashPassword } from "../../../shared/utils/password.util.js";
import { AppError } from "../../../shared/errors/app-errors.js";
import type { RegisterDTO } from "../dto/register.dto.js";

export interface RegisteredUser {
  id: string;
  name: string;
  email: string;
  status: string;
  emailVerified: boolean;
  createdAt: Date;
}

class AuthService {
  async register(data: RegisterDTO): Promise<RegisteredUser> {
    const email = data.email.toLowerCase().trim();

    // 1. Check whether the email already exists.
    const existingUser = await userRepository.findByEmail(email);

    if (existingUser) {
      throw new AppError(
        "An account with this email already exists",
        409,
        "EMAIL_ALREADY_EXISTS"
      );
    }

    // 2. Hash the password.
    const passwordHash = await hashPassword(data.password);

    try {
      // 3. Create the user.
      const user = await userRepository.createUser({
        name: data.name.trim(),
        email,
        passwordHash,
      });

      // 4. Return only safe user information.
      return {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        status: user.status,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
      };
    } catch (error: unknown) {
      // Handle concurrent registration attempts.
      // MongoDB duplicate key error code: 11000.
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
      ) {
        throw new AppError(
          "An account with this email already exists",
          409,
          "EMAIL_ALREADY_EXISTS"
        );
      }

      throw error;
    }
  }
}

export const authService = new AuthService();
