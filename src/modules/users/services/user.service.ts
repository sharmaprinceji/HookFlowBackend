
import { Types } from "mongoose";

import { userRepository } from "../repositories/user.repository.js";
import { AppError } from "../../../shared/errors/app-errors.js";

import type { UpdateProfileDTO } from "../dto/update-profile.dto.js";
import type { ListUsersDTO } from "../dto/list-users.dto.js";
import type { UpdateUserStatusDTO } from "../dto/update-user-status.dto.js";
import type { ChangePasswordDTO } from "../dto/change-password.dto.js";
import type { UpdateUserRoleDTO } from "../dto/update-user-role.dto.js";

import {
  UserRole,
  UserStatus,
} from "../models/user.model.js";

import { sessionRepository } from "../../auth/repositories/session.repository.js";

import {
  comparePassword,
  hashPassword,
} from "../../../shared/utils/password.util.js";

import { AuditAction } from "../models/audit-log.model.js";
import { auditLogService } from "./audit-log.service.js";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  status: string;
  role: string;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

class UserService {
  // Convert database user into a safe response.
  private toProfile(user: {
    _id: { toString(): string };
    name: string;
    email: string;
    status: string;
    role: string;
    emailVerified: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): UserProfile {
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      status: user.status,
      role: user.role,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  // Protect the last active administrator.
  private async protectLastActiveAdmin(user: {
    role: UserRole;
    status: UserStatus;
  }): Promise<void> {
    if (
      user.role === UserRole.ADMIN &&
      user.status === UserStatus.ACTIVE
    ) {
      const count = await userRepository.countActiveAdmins();

      if (count <= 1) {
        throw new AppError(
          "Cannot remove or disable the last active administrator",
          409,
          "LAST_ADMIN_PROTECTION"
        );
      }
    }
  }

  // Get logged-in user's profile.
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

  // Update logged-in user's profile.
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

  // Admin: list users with pagination and filters.
  async listUsers(query: ListUsersDTO) {
    const result = await userRepository.findUsers(query);

    const totalPages = Math.ceil(
      result.total / query.limit
    );

    return {
      users: result.users.map((user) => ({
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      })),

      pagination: {
        total: result.total,
        page: query.page,
        limit: query.limit,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1,
      },
    };
  }

  // Admin: update a user's account status.
  async updateUserStatus(
    userId: string,
    data: UpdateUserStatusDTO,
    actorId: string = userId
  ) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new AppError(
        "Invalid user ID",
        400,
        "INVALID_USER_ID"
      );
    }

    const existingUser = await userRepository.findById(userId);

    if (!existingUser) {
      throw new AppError(
        "User not found",
        404,
        "USER_NOT_FOUND"
      );
    }

    if (data.status !== UserStatus.ACTIVE) {
      await this.protectLastActiveAdmin(existingUser);
    }

    const user = await userRepository.updateUserStatus(
      userId,
      data.status
    );

    if (!user) {
      throw new AppError(
        "User status update failed",
        500,
        "USER_STATUS_UPDATE_FAILED"
      );
    }

    if (
      data.status === UserStatus.INACTIVE ||
      data.status === UserStatus.SUSPENDED
    ) {
      await sessionRepository.revokeAllUserSessions(userId);
    }

    await auditLogService.record(
      AuditAction.USER_STATUS_UPDATED,
      {
        actorId,
        targetUserId: userId,
      },
      {
        previousStatus: existingUser.status,
        newStatus: user.status,
      }
    );

    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
      updatedAt: user.updatedAt,
    };
  }

  // Change logged-in user's password.
  async changePassword(
    userId: string,
    data: ChangePasswordDTO
  ): Promise<void> {
    const user = await userRepository.findByIdWithPassword(userId);

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new AppError(
        "User not found or inactive",
        404,
        "USER_NOT_FOUND"
      );
    }

    const isPasswordValid = await comparePassword(
      data.currentPassword,
      user.passwordHash
    );

    if (!isPasswordValid) {
      throw new AppError(
        "Current password is incorrect",
        400,
        "INVALID_CURRENT_PASSWORD"
      );
    }

    const newPasswordHash = await hashPassword(
      data.newPassword
    );

    const updated = await userRepository.updatePassword(
      userId,
      newPasswordHash
    );

    if (!updated) {
      throw new AppError(
        "Password update failed",
        500,
        "PASSWORD_UPDATE_FAILED"
      );
    }

    await sessionRepository.revokeAllUserSessions(userId);

    await auditLogService.record(
      AuditAction.USER_PASSWORD_CHANGED,
      {
        actorId: userId,
        targetUserId: userId,
      }
    );
  }

  // Deactivate logged-in user's own account.
  async deactivateMyAccount(userId: string): Promise<void> {
    const existingUser = await userRepository.findById(userId);

    if (!existingUser) {
      throw new AppError(
        "User not found",
        404,
        "USER_NOT_FOUND"
      );
    }

    await this.protectLastActiveAdmin(existingUser);

    const user = await userRepository.updateUserStatus(
      userId,
      UserStatus.INACTIVE
    );

    if (!user) {
      throw new AppError(
        "Account deactivation failed",
        500,
        "ACCOUNT_DEACTIVATION_FAILED"
      );
    }

    await sessionRepository.revokeAllUserSessions(userId);

    await auditLogService.record(
      AuditAction.USER_ACCOUNT_DEACTIVATED,
      {
        actorId: userId,
        targetUserId: userId,
      },
      {
        previousStatus: existingUser.status,
        newStatus: UserStatus.INACTIVE,
      }
    );
  }

  // Admin: get a specific user's details.
  async getUserById(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new AppError(
        "Invalid user ID",
        400,
        "INVALID_USER_ID"
      );
    }

    const user = await userRepository.findUserDetailsById(
      userId
    );

    if (!user) {
      throw new AppError(
        "User not found",
        404,
        "USER_NOT_FOUND"
      );
    }

    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  // Admin: permanently delete a user.
  async deleteUser(
    userId: string,
    adminId: string
  ): Promise<void> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new AppError(
        "Invalid user ID",
        400,
        "INVALID_USER_ID"
      );
    }

    if (userId === adminId) {
      throw new AppError(
        "You cannot delete your own account",
        400,
        "SELF_DELETION_NOT_ALLOWED"
      );
    }

    const user = await userRepository.findById(userId);

    if (!user) {
      throw new AppError(
        "User not found",
        404,
        "USER_NOT_FOUND"
      );
    }

    await this.protectLastActiveAdmin(user);

    await sessionRepository.revokeAllUserSessions(userId);

    const deleted = await userRepository.deleteUser(userId);

    if (!deleted) {
      throw new AppError(
        "User deletion failed",
        500,
        "USER_DELETE_FAILED"
      );
    }

    await auditLogService.record(
      AuditAction.USER_DELETED,
      {
        actorId: adminId,
        targetUserId: userId,
      },
      {
        deletedUserEmail: user.email,
        deletedUserRole: user.role,
      }
    );
  }

  // Admin: update another user's role.
  async updateUserRole(
    targetUserId: string,
    adminId: string,
    data: UpdateUserRoleDTO
  ) {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new AppError(
        "Invalid user ID",
        400,
        "INVALID_USER_ID"
      );
    }

    if (targetUserId === adminId) {
      throw new AppError(
        "You cannot change your own role",
        403,
        "SELF_ROLE_CHANGE_NOT_ALLOWED"
      );
    }

    const targetUser = await userRepository.findById(
      targetUserId
    );

    if (!targetUser) {
      throw new AppError(
        "User not found",
        404,
        "USER_NOT_FOUND"
      );
    }

    if (data.role !== UserRole.ADMIN) {
      await this.protectLastActiveAdmin(targetUser);
    }

    const updatedUser = await userRepository.updateUserRole(
      targetUserId,
      data.role
    );

    if (!updatedUser) {
      throw new AppError(
        "Role update failed",
        500,
        "ROLE_UPDATE_FAILED"
      );
    }

    await auditLogService.record(
      AuditAction.USER_ROLE_UPDATED,
      {
        actorId: adminId,
        targetUserId,
      },
      {
        previousRole: targetUser.role,
        newRole: updatedUser.role,
      }
    );

    return {
      id: updatedUser._id.toString(),
      name: updatedUser.name,
      email: updatedUser.email,
      role: updatedUser.role,
      status: updatedUser.status,
      updatedAt: updatedUser.updatedAt,
    };
  }
}

export const userService = new UserService();
