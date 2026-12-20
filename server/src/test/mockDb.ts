import crypto from "crypto";
import type {
  DbClient,
  PasswordResetTokenRecord,
  RefreshTokenRecord,
  ResultRecord,
  SettingRecord,
  UserRecord,
} from "../lib/prisma";

function makeId(): string {
  return crypto.randomBytes(10).toString("hex");
}

export function createMockDb(): DbClient {
  const users = new Map<string, UserRecord>();
  const refreshTokens = new Map<string, RefreshTokenRecord>();
  const resetTokens = new Map<string, PasswordResetTokenRecord>();
  const results = new Map<string, ResultRecord>();
  const settings = new Map<string, SettingRecord>();

  return {
    user: {
      async findUnique({ where }) {
        for (const u of users.values()) {
          if (where.id && u.id === where.id) return u;
          if (where.email && u.email === where.email) return u;
          if (where.username && u.username === where.username) return u;
          if (where.googleId && u.googleId === where.googleId) return u;
        }
        return null;
      },
      async findFirst({ where }) {
        for (const u of users.values()) {
          for (const cond of where.OR) {
            if (cond.email && u.email === cond.email) return u;
            if (cond.username && u.username === cond.username) return u;
            if (cond.googleId && u.googleId === cond.googleId) return u;
          }
        }
        return null;
      },
      async create({ data }) {
        const now = new Date();
        const record: UserRecord = {
          id: makeId(),
          username: data.username,
          email: data.email,
          passwordHash: data.passwordHash ?? null,
          googleId: data.googleId ?? null,
          createdAt: now,
          updatedAt: now,
        };
        users.set(record.id, record);
        return record;
      },
      async update({ where, data }) {
        const existing = users.get(where.id);
        if (!existing) throw new Error("User not found");
        const updated: UserRecord = {
          ...existing,
          ...data,
          updatedAt: new Date(),
        };
        users.set(where.id, updated);
        return updated;
      },
      async delete({ where }) {
        const existing = users.get(where.id);
        if (!existing) throw new Error("User not found");
        users.delete(where.id);
        for (const [k, t] of refreshTokens.entries()) {
          if (t.userId === where.id) refreshTokens.delete(k);
        }
        for (const [k, t] of resetTokens.entries()) {
          if (t.userId === where.id) resetTokens.delete(k);
        }
        for (const [k, r] of results.entries()) {
          if (r.userId === where.id) results.delete(k);
        }
        settings.delete(where.id);
        return existing;
      },
    },
    refreshToken: {
      async findUnique({ where }) {
        return refreshTokens.get(where.tokenHash) ?? null;
      },
      async create({ data }) {
        const record: RefreshTokenRecord = {
          id: makeId(),
          tokenHash: data.tokenHash,
          userId: data.userId,
          expiresAt: data.expiresAt,
          revokedAt: null,
          replacedByHash: null,
          createdAt: new Date(),
        };
        refreshTokens.set(record.tokenHash, record);
        return record;
      },
      async update({ where, data }) {
        const existing = refreshTokens.get(where.tokenHash);
        if (!existing) throw new Error("Refresh token not found");
        const updated: RefreshTokenRecord = { ...existing, ...data };
        refreshTokens.set(where.tokenHash, updated);
        return updated;
      },
      async updateMany({ where, data }) {
        let count = 0;
        for (const [k, t] of refreshTokens.entries()) {
          if (t.userId === where.userId && t.revokedAt === null) {
            refreshTokens.set(k, { ...t, revokedAt: data.revokedAt });
            count++;
          }
        }
        return { count };
      },
    },
    passwordResetToken: {
      async findUnique({ where }) {
        return resetTokens.get(where.tokenHash) ?? null;
      },
      async create({ data }) {
        const record: PasswordResetTokenRecord = {
          id: makeId(),
          tokenHash: data.tokenHash,
          userId: data.userId,
          expiresAt: data.expiresAt,
          usedAt: null,
          createdAt: new Date(),
        };
        resetTokens.set(record.tokenHash, record);
        return record;
      },
      async update({ where, data }) {
        for (const [k, t] of resetTokens.entries()) {
          if (t.id === where.id) {
            const updated: PasswordResetTokenRecord = { ...t, usedAt: data.usedAt };
            resetTokens.set(k, updated);
            return updated;
          }
        }
        throw new Error("Reset token not found");
      },
      async deleteMany({ where }) {
        let count = 0;
        for (const [k, t] of resetTokens.entries()) {
          if (t.userId === where.userId) {
            resetTokens.delete(k);
            count++;
          }
        }
        return { count };
      },
    },
    result: {
      async create({ data }) {
        const record: ResultRecord = {
          ...data,
          id: makeId(),
          createdAt: new Date(),
        };
        results.set(record.id, record);
        return record;
      },
      async findMany({ where, orderBy, skip = 0, take = 100, include }) {
        let list = Array.from(results.values());
        if (where?.userId) list = list.filter((r) => r.userId === where.userId);
        if (where?.mode) list = list.filter((r) => r.mode === where.mode);
        if (where?.duration !== undefined) list = list.filter((r) => r.duration === where.duration);
        if (where?.createdAt?.gte) {
          const minTime = where.createdAt.gte.getTime();
          list = list.filter((r) => r.createdAt.getTime() >= minTime);
        }

        if (orderBy) {
          const [[field, dir]] = Object.entries(orderBy);
          list.sort((a, b) => {
            const av = a[field as keyof ResultRecord];
            const bv = b[field as keyof ResultRecord];
            const cmp =
              av instanceof Date && bv instanceof Date
                ? av.getTime() - bv.getTime()
                : Number(av) - Number(bv);
            return dir === "asc" ? cmp : -cmp;
          });
        }

        const sliced = list.slice(skip, skip + take);
        if (include?.user) {
          return sliced.map((r) => ({
            ...r,
            user: { username: users.get(r.userId)?.username ?? "unknown" },
          }));
        }
        return sliced;
      },
      async count({ where }) {
        let list = Array.from(results.values());
        if (where?.userId) list = list.filter((r) => r.userId === where.userId);
        if (where?.mode) list = list.filter((r) => r.mode === where.mode);
        if (where?.duration !== undefined) list = list.filter((r) => r.duration === where.duration);
        if (where?.createdAt?.gte) {
          const minTime = where.createdAt.gte.getTime();
          list = list.filter((r) => r.createdAt.getTime() >= minTime);
        }
        return list.length;
      },
    },
    setting: {
      async findUnique({ where }) {
        return settings.get(where.userId) ?? null;
      },
      async upsert({ where, create, update }) {
        const existing = settings.get(where.userId);
        if (existing) {
          const updated: SettingRecord = {
            ...existing,
            data: update.data,
            updatedAt: new Date(),
          };
          settings.set(where.userId, updated);
          return updated;
        }
        const record: SettingRecord = {
          id: makeId(),
          userId: create.userId,
          data: create.data,
          updatedAt: new Date(),
        };
        settings.set(where.userId, record);
        return record;
      },
    },
    async $queryRaw() {
      return [{ ok: 1 }];
    },
  };
}
