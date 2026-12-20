import { PrismaClient } from "@prisma/client";

export interface UserRecord {
  id: string;
  username: string;
  email: string;
  passwordHash: string | null;
  googleId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RefreshTokenRecord {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedByHash: string | null;
  createdAt: Date;
}

export interface PasswordResetTokenRecord {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export interface ResultRecord {
  id: string;
  userId: string;
  mode: string;
  duration: number;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  charsCorrect: number;
  charsIncorrect: number;
  charsExtra: number;
  charsMissed: number;
  punctuation: boolean;
  numbers: boolean;
  difficulty: string;
  quoteAuthor: string | null;
  samples: unknown;
  keyTimings: unknown;
  createdAt: Date;
  user?: { username: string };
}

export interface SettingRecord {
  id: string;
  userId: string;
  data: unknown;
  updatedAt: Date;
}

export interface DbClient {
  user: {
    findUnique(args: { where: { id?: string; email?: string; username?: string; googleId?: string } }): Promise<UserRecord | null>;
    findFirst(args: { where: { OR: Array<{ email?: string; username?: string; googleId?: string }> } }): Promise<UserRecord | null>;
    create(args: { data: { username: string; email: string; passwordHash?: string | null; googleId?: string | null } }): Promise<UserRecord>;
    update(args: { where: { id: string }; data: Partial<Pick<UserRecord, "username" | "passwordHash" | "googleId">> }): Promise<UserRecord>;
    delete(args: { where: { id: string } }): Promise<UserRecord>;
  };
  refreshToken: {
    findUnique(args: { where: { tokenHash: string } }): Promise<RefreshTokenRecord | null>;
    create(args: { data: { tokenHash: string; userId: string; expiresAt: Date } }): Promise<RefreshTokenRecord>;
    update(args: { where: { tokenHash: string }; data: Partial<Pick<RefreshTokenRecord, "revokedAt" | "replacedByHash">> }): Promise<RefreshTokenRecord>;
    updateMany(args: { where: { userId: string; revokedAt: null }; data: { revokedAt: Date } }): Promise<{ count: number }>;
  };
  passwordResetToken: {
    findUnique(args: { where: { tokenHash: string } }): Promise<PasswordResetTokenRecord | null>;
    create(args: { data: { tokenHash: string; userId: string; expiresAt: Date } }): Promise<PasswordResetTokenRecord>;
    update(args: { where: { id: string }; data: { usedAt: Date } }): Promise<PasswordResetTokenRecord>;
    deleteMany(args: { where: { userId: string } }): Promise<{ count: number }>;
  };
  result: {
    create(args: {
      data: Omit<ResultRecord, "id" | "createdAt" | "user">;
    }): Promise<ResultRecord>;
    findMany(args: {
      where?: {
        userId?: string;
        mode?: string;
        duration?: number;
        createdAt?: { gte?: Date };
      };
      orderBy?: Record<string, "asc" | "desc">;
      skip?: number;
      take?: number;
      include?: { user?: { select: { username: true } } };
    }): Promise<ResultRecord[]>;
    count(args: {
      where?: {
        userId?: string;
        mode?: string;
        duration?: number;
        createdAt?: { gte?: Date };
      };
    }): Promise<number>;
  };
  setting: {
    findUnique(args: { where: { userId: string } }): Promise<SettingRecord | null>;
    upsert(args: {
      where: { userId: string };
      create: { userId: string; data: unknown };
      update: { data: unknown };
    }): Promise<SettingRecord>;
  };
  $queryRaw?(query: TemplateStringsArray): Promise<unknown>;
  $disconnect?(): Promise<void>;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient();
  }
  return globalForPrisma.prisma;
}
