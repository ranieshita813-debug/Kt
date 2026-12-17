/**
 * @kt/policy — Policy base class
 *
 * Extend this to define authorization logic for a resource. Each method
 * receives `(user, resource)` and returns true (allow), false (deny), or
 * undefined (defer to the next check / fallback).
 *
 * Example:
 *   export class PostPolicy extends Policy {
 *     async update(user, post) {
 *       return post.userId === user.id || user.role === 'admin';
 *     }
 *   }
 */

import type { PolicyUser, AbilityResult } from './types.js';

export abstract class PolicyClass<Resource = any, User = PolicyUser> {
  view?(_user: User, _resource: Resource): AbilityResult;
  create?(_user: User, _resource?: Resource): AbilityResult;
  update?(_user: User, _resource: Resource): AbilityResult;
  delete?(_user: User, _resource: Resource): AbilityResult;
  restore?(_user: User, _resource: Resource): AbilityResult;
  forceDelete?(_user: User, _resource: Resource): AbilityResult;

  // Allow arbitrary abilities beyond the standard CRUD set.
  [ability: string]: ((user: User, resource?: any) => AbilityResult) | undefined;
}

export { type PolicyClass as Policy };
