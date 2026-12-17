
import { userRepository } from "../repositories/user.repository.js";
import { AppError } from "../../../shared/errors/app-errors.js";
import type { UpdateProfileDTO } from "../dto/update-profile.dto.js";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  status: string;
  role:string;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

class UserService {
  private toProfile(user: {
    _id: { toString(): string };
    name: string;
    email: string;
    status: string;
    role:string;
    emailVerified: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): UserProfile {
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      status: user.status,
      role:user.role,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  async getMyProfile(userId: string): Promise<UserProfile> {
    const user = await userRepository.findById(userId);

    if (!user) {
      throw new AppError(
        "User not found",
        404,
        "USER_NOT_FOUND"
      );
    }

    return this.toProfile(user);
  }

  async updateMyProfile(
    userId: string,
    data: UpdateProfileDTO
  ): Promise<UserProfile> {
    const user = await userRepository.updateProfile(
      userId,
      data
    );

    if (!user) {
      throw new AppError(
        "User not found",
        404,
        "USER_NOT_FOUND"
      );
    }

    return this.toProfile(user);
  }
}

export const userService = new UserService();
