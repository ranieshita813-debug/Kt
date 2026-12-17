import { UserAdapter, type User, type RegisterData } from '@kt/auth';

/**
 * In-memory UserAdapter for the Kt demo app.
 *
 * In production, replace this with an adapter backed by @kt/orm or an external
 * database (PostgreSQL, MySQL, SQLite).
 */
const users = new Map<string, User>();
let nextId = 1;

export class InMemoryUserAdapter implements UserAdapter {
  async getUserByEmail(email: string): Promise<User | null> {
    for (const user of users.values()) {
      if (user.email.toLowerCase() === email.toLowerCase()) return user;
    }
    return null;
  }

  async getUserById(id: string | number): Promise<User | null> {
    return users.get(String(id)) ?? null;
  }

  async createUser(data: Omit<RegisterData, 'confirmPassword'> & { role?: string }): Promise<User> {
    const id = String(nextId++);
    const user: User = {
      id,
      email: data.email,
      passwordHash: data.passwordHash,
      role: data.role ?? 'user',
      permissions: data.permissions,
      emailVerified: false,
      ...data,
    };
    users.set(id, user);
    return user;
  }

  async updateUser(id: string | number, data: Partial<User>): Promise<User> {
    const user = users.get(String(id));
    if (!user) throw new Error('USER_NOT_FOUND');
    const updated = { ...user, ...data };
    users.set(String(id), updated);
    return updated;
  }

  /** Seed a demo user (call once at boot). */
  seedDemoUser(): User {
    const demo: User = {
      id: '1',
      email: 'demo@kt.dev',
      passwordHash: 'pbkdf2$v2$600000$demo$demo', // placeholder; real hash set via register
      role: 'admin',
      permissions: ['posts:create', 'posts:delete', 'users:manage'],
      emailVerified: true,
    };
    users.set('1', demo);
    return demo;
  }

  /** All users (for admin listing). */
  listUsers(): User[] {
    return Array.from(users.values());
  }
}
