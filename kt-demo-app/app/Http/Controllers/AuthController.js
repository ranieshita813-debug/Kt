/**
 * AuthController — handles registration, login, logout, and profile.
 *
 * The AuthManager instance is attached to `req.authManager` by
 * `initAuthMiddleware` in the server. The current user is available on
 * `req.user` (set by `authMiddleware`) or via `req.authManager.currentUser(req)`.
 */ export class AuthController {
    authManager;
    constructor(authManager){
        this.authManager = authManager;
    }
    /** GET /auth/me — return the currently authenticated user. */ async me(req, res) {
        const user = await this.authManager.currentUser(req);
        if (!user) {
            res.status(401).json({
                error: 'Not authenticated',
                code: 'UNAUTHENTICATED'
            });
            return;
        }
        res.json({
            user
        });
    }
    /** POST /auth/register — create a new account. */ async register(req, res) {
        const body = req.body ?? {};
        const { email, password, name } = body;
        if (!email || !password) {
            res.status(422).json({
                error: 'Email and password are required',
                code: 'VALIDATION_ERROR'
            });
            return;
        }
        try {
            const { user } = await this.authManager.register({
                email,
                password,
                name,
                role: 'user'
            });
            res.status(201).json({
                message: 'Registered successfully',
                user
            });
        } catch (err) {
            if (err.message === 'EMAIL_ALREADY_REGISTERED') {
                res.status(409).json({
                    error: 'Email already registered',
                    code: 'EMAIL_ALREADY_REGISTERED'
                });
                return;
            }
            res.status(500).json({
                error: err.message ?? 'Registration failed',
                code: 'REGISTRATION_FAILED'
            });
        }
    }
    /** POST /auth/login — authenticate and issue access + refresh tokens. */ async login(req, res) {
        const body = req.body ?? {};
        const { email, password } = body;
        if (!email || !password) {
            res.status(422).json({
                error: 'Email and password are required',
                code: 'VALIDATION_ERROR'
            });
            return;
        }
        try {
            const { user, accessToken, refreshToken } = await this.authManager.login(email, password);
            // Store userId in session for cookie-based auth fallback
            if (req.session?.put) {
                req.session.put('userId', user.id);
                await req.session.save();
            }
            res.json({
                message: 'Logged in successfully',
                user,
                accessToken,
                refreshToken
            });
        } catch (err) {
            if (err.message === 'INVALID_CREDENTIALS') {
                res.status(401).json({
                    error: 'Invalid email or password',
                    code: 'INVALID_CREDENTIALS'
                });
                return;
            }
            res.status(500).json({
                error: err.message ?? 'Login failed',
                code: 'LOGIN_FAILED'
            });
        }
    }
    /** POST /auth/logout — revoke the refresh token and clear the session. */ async logout(req, res) {
        const body = req.body ?? {};
        const refreshToken = body.refreshToken;
        if (refreshToken) {
            try {
                await this.authManager.logout(refreshToken);
            } catch  {
            // Ignore errors revoking a token that may already be revoked
            }
        }
        if (req.session?.destroy) {
            await req.session.destroy();
        }
        res.json({
            message: 'Logged out successfully'
        });
    }
    /** POST /auth/refresh — exchange a refresh token for a new access token. */ async refresh(req, res) {
        const body = req.body ?? {};
        const { refreshToken } = body;
        if (!refreshToken) {
            res.status(422).json({
                error: 'Refresh token is required',
                code: 'VALIDATION_ERROR'
            });
            return;
        }
        try {
            const pair = await this.authManager.refresh(refreshToken);
            res.json({
                message: 'Token refreshed',
                ...pair
            });
        } catch (err) {
            res.status(401).json({
                error: err.message ?? 'Invalid refresh token',
                code: 'INVALID_REFRESH_TOKEN'
            });
        }
    }
    /** POST /auth/change-password — change the current user's password. */ async changePassword(req, res) {
        const user = req.user;
        if (!user) {
            res.status(401).json({
                error: 'Authentication required',
                code: 'UNAUTHENTICATED'
            });
            return;
        }
        const body = req.body ?? {};
        const { oldPassword, newPassword } = body;
        if (!oldPassword || !newPassword) {
            res.status(422).json({
                error: 'Old and new password are required',
                code: 'VALIDATION_ERROR'
            });
            return;
        }
        try {
            await this.authManager.changePassword(user.id, oldPassword, newPassword);
            res.json({
                message: 'Password changed successfully'
            });
        } catch (err) {
            if (err.message === 'INVALID_PASSWORD') {
                res.status(401).json({
                    error: 'Current password is incorrect',
                    code: 'INVALID_PASSWORD'
                });
                return;
            }
            res.status(500).json({
                error: err.message ?? 'Password change failed',
                code: 'PASSWORD_CHANGE_FAILED'
            });
        }
    }
    /** GET /auth/users — admin-only: list all users. */ async listUsers(req, res) {
        const user = req.user;
        if (!user || user.role !== 'admin') {
            res.status(403).json({
                error: 'Admin access required',
                code: 'FORBIDDEN'
            });
            return;
        }
        const adapter = this.authManager.adapter;
        const users = adapter.listUsers?.() ?? [];
        res.json({
            users: users.map((u)=>({
                    id: u.id,
                    email: u.email,
                    role: u.role,
                    emailVerified: u.emailVerified
                }))
        });
    }
}
