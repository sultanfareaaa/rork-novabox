import AsyncStorage from "@react-native-async-storage/async-storage";
import { User } from "@/types";

const USERS_KEY = "terabox_users";

class UserRepository {
  private users: User[] = [];
  private initialized = false;

  async init(): Promise<void> {
    if (this.initialized) return;

    try {
      const stored = await AsyncStorage.getItem(USERS_KEY);
      if (stored) {
        this.users = JSON.parse(stored);
      }
      this.initialized = true;
      console.log("UserRepository initialized with", this.users.length, "users");
    } catch (error) {
      console.error("Failed to load users from storage:", error);
      this.users = [];
      this.initialized = true;
    }
  }

  private async save(): Promise<void> {
    try {
      await AsyncStorage.setItem(USERS_KEY, JSON.stringify(this.users));
      console.log("Users saved to storage");
    } catch (error) {
      console.error("Failed to save users to storage:", error);
    }
  }

  async findByEmail(email: string): Promise<User | undefined> {
    await this.init();
    return this.users.find((user) => user.email.toLowerCase() === email.toLowerCase());
  }

  async createUser(user: User): Promise<void> {
    await this.init();
    this.users.push(user);
    await this.save();
    console.log("Created user:", user.email);
  }

  async updateUser(userId: string, updates: Partial<User>): Promise<void> {
    await this.init();
    const index = this.users.findIndex((user) => user.id === userId);
    if (index !== -1) {
      this.users[index] = { ...this.users[index], ...updates };
      await this.save();
      console.log("Updated user:", userId);
    }
  }
}

export const userRepository = new UserRepository();
