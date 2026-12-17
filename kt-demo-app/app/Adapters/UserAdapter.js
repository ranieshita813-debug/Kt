/**
 * In-memory UserAdapter for the Kt demo app.
 *
 * In production, replace this with an adapter backed by @kt/orm or an external
 * database (PostgreSQL, MySQL, SQLite).
 */ const users = new Map();
let nextId = 1;
export class InMemoryUserAdapter {
    async getUserByEmail(email) {
        for (const user of users.values()){
            if (user.email.toLowerCase() === email.toLowerCase()) return user;
        }
        return null;
    }
    async getUserById(id) {
        return users.get(String(id)) ?? null;
    }
    async createUser(data) {
        const id = String(nextId++);
        const user = {
            id,
            email: data.email,
            passwordHash: data.passwordHash,
            role: data.role ?? 'user',
            permissions: data.permissions,
            emailVerified: false,
            ...data
        };
        users.set(id, user);
        return user;
    }
    async updateUser(id, data) {
        const user = users.get(String(id));
        if (!user) throw new Error('USER_NOT_FOUND');
        const updated = {
            ...user,
            ...data
        };
        users.set(String(id), updated);
        return updated;
    }
    /** Seed a demo user (call once at boot). */ seedDemoUser() {
        const demo = {
            id: '1',
            email: 'demo@kt.dev',
            passwordHash: 'pbkdf2$v2$600000$demo$demo',
            role: 'admin',
            permissions: [
                'posts:create',
                'posts:delete',
                'users:manage'
            ],
            emailVerified: true
        };
        users.set('1', demo);
        return demo;
    }
    /** All users (for admin listing). */ listUsers() {
        return Array.from(users.values());
    }
}
