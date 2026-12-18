
import {
  UserModel,
  UserRole,
  UserStatus,
  type IUser,
  type UserDocument,
} from "../models/user.model.js";



export interface ListUsersQuery {
  page: number;
  limit: number;
  search?: string;
  status?: string;
  role?: string;
}

export interface PaginatedUsers {
  users: UserDocument[];
  total: number;
}

export type CreateUserInput = Pick<
  IUser,
  "name" | "email" | "passwordHash"
>;

export type UpdateUserInput = Partial<
  Pick<IUser, "name" | "status" | "emailVerified">
>;

class UserRepository {
  // Create user
  async createUser(
    data: CreateUserInput
  ): Promise<UserDocument> {
    return UserModel.create(data);
  }

  // Find user by email
  async findByEmail(
    email: string
  ): Promise<UserDocument | null> {
    return UserModel.findOne({
      email: email.toLowerCase(),
    });
  }

  // Find user by ID
  async findById(
    userId: string
  ): Promise<UserDocument | null> {
    return UserModel.findById(userId);
  }

  // Find user including password hash
  async findByIdWithPassword(
    userId: string
  ): Promise<UserDocument | null> {
    return UserModel.findById(userId).select("+passwordHash");
  }

  // Find user by email including password hash
  async findByEmailWithPassword(
    email: string
  ): Promise<UserDocument | null> {
    return UserModel.findOne({
      email: email.toLowerCase(),
    }).select("+passwordHash");
  }

  // Update user
  async updateUser(
    userId: string,
    data: UpdateUserInput
  ): Promise<UserDocument | null> {
    return UserModel.findByIdAndUpdate(
      userId,
      { $set: data },
      {
        new: true,
        runValidators: true,
      }
    );
  }

  // Delete user
  async deleteUser(userId: string): Promise<boolean> {
    const result = await UserModel.deleteOne({
      _id: userId,
    });

    return result.deletedCount > 0;
  }


  async updateProfile(
    userId: string,
    data: { name: string }
  ): Promise<UserDocument | null> {
    return UserModel.findByIdAndUpdate(
      userId,
      {
        $set: {
          name: data.name,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );
  }

async findUsers(query: ListUsersQuery): Promise<PaginatedUsers> {
  const { page, limit, search, status, role } = query;

  const filter: Record<string, unknown> = {};

  if (search) {
    const escapedSearch = search.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    filter.$or = [
      { name: { $regex: escapedSearch, $options: "i" } },
      { email: { $regex: escapedSearch, $options: "i" } },
    ];
  }

  if (status) filter.status = status;
  if (role) filter.role = role;

  const [users, total] = await Promise.all([
    UserModel.find(filter)
      .select("-passwordHash")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    UserModel.countDocuments(filter),
  ]);

  return {
    users: users as UserDocument[],
    total,
  };
}



async updateUserStatus(
  userId: string,
  status: UserStatus
): Promise<UserDocument | null> {
  return UserModel.findByIdAndUpdate(
    userId,
    { $set: { status } },
    {
      new: true,
      runValidators: true,
    }
  );
}

async updatePassword(
  userId: string,
  passwordHash: string
): Promise<boolean> {
  const result = await UserModel.updateOne(
    { _id: userId },
    { $set: { passwordHash } }
  );

  return result.modifiedCount > 0;
}


async findUserDetailsById(userId: string) {
  return UserModel.findById(userId)
    .select("-passwordHash")
    .lean();
}

async deleteUserById(userId: string): Promise<boolean> {
  const result = await UserModel.deleteOne({
    _id: userId,
  });

  return result.deletedCount > 0;
}


async countActiveAdmins(): Promise<number> {
  return UserModel.countDocuments({
    role: UserRole.ADMIN,
    status: UserStatus.ACTIVE,
  });
}

async updateUserRole(
  userId: string,
  role: UserRole
): Promise<UserDocument | null> {
  return UserModel.findByIdAndUpdate(
    userId,
    { $set: { role } },
    {
      new: true,
      runValidators: true,
    }
  );
}


}

export const userRepository = new UserRepository();
