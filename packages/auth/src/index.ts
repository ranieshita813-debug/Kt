export { AuthManager, type User, type RegisterData, type LoginResult, type TokenPair, type AuthOptions, type UserAdapter, type TokenStore, MemoryTokenStore } from './AuthManager.js';
export {
  signJwt,
  verifyJwt,
  generateOpaqueToken,
  signOpaqueToken,
  verifyOpaqueToken,
  constantTimeEqStr,
} from './tokens.js';
export {
  authMiddleware,
  guestMiddleware,
  roleMiddleware,
  permissionMiddleware,
  emailVerifiedMiddleware,
  initAuthMiddleware,
  type AuthMiddlewareOptions,
  type RoleOptions,
  type PermissionOptions,
} from './middleware.js';
