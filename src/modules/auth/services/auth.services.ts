
import { userRepository } from "../../users/repositories/user.repository.js";
import { UserStatus } from "../../users/models/user.model.js";
import {
  hashPassword,
  comparePassword,
} from "../../../shared/utils/password.util.js";
import {
  generateAccessToken,
  generateRefreshToken,
} from "../../../shared/utils/jwt.util.js";
import { AppError } from "../../../shared/errors/app-errors.js";
import type { RegisterDTO } from "../dto/register.dto.js";
import type { LoginDTO } from "../dto/login.dto.js";

export interface RegisteredUser {
  id: string;
  name: string;
  email: string;
  status: string;
  emailVerified: boolean;
  createdAt: Date;
}

export interface LoginResponse {
  user: {
    id: string;
    name: string;
    email: string;
    status: string;
    emailVerified: boolean;
  };
  tokens: {
    accessToken: string;
    refreshToken: string;
    tokenType: "Bearer";
    expiresIn: number;
  };
}

class AuthService {
  // REGISTER
  async register(data: RegisterDTO): Promise<RegisteredUser> {
    const email = data.email.toLowerCase().trim();

    const existingUser = await userRepository.findByEmail(email);

    if (existingUser) {
      throw new AppError(
        "An account with this email already exists",
        409,
        "EMAIL_ALREADY_EXISTS"
      );
    }

    const passwordHash = await hashPassword(data.password);

    try {
      const user = await userRepository.createUser({
        name: data.name.trim(),
        email,
        passwordHash,
      });

      return {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        status: user.status,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
      };
    } catch (error: unknown) {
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

  // LOGIN
  async login(data: LoginDTO): Promise<LoginResponse> {
    const email = data.email.toLowerCase().trim();

    // 1. Find user with password hash.
    const user = await userRepository.findByEmailWithPassword(email);

    if (!user) {
      throw new AppError(
        "Invalid email or password",
        401,
        "INVALID_CREDENTIALS"
      );
    }

    // 2. Check account status.
    if (user.status !== UserStatus.ACTIVE) {
      throw new AppError(
        "Your account is not active",
        403,
        "ACCOUNT_NOT_ACTIVE"
      );
    }

    // 3. Verify password.
    const isPasswordValid = await comparePassword(
      data.password,
      user.passwordHash
    );

    if (!isPasswordValid) {
      throw new AppError(
        "Invalid email or password",
        401,
        "INVALID_CREDENTIALS"
      );
    }

    // 4. Generate JWT tokens.
    const tokenPayload = {
      userId: user._id.toString(),
      email: user.email,
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    // 5. Return safe user information and tokens.
    return {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        status: user.status,
        emailVerified: user.emailVerified,
      },
      tokens: {
        accessToken,
        refreshToken,
        tokenType: "Bearer",
        expiresIn: 900,
      },
    };
  }
}

export const authService = new AuthService();
