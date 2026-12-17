
import { UserModel, type IUser, type UserDocument } from "../models/user.model.js";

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

}

export const userRepository = new UserRepository();
