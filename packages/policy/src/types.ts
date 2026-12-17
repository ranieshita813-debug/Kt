/**
 * @kt/policy — types
 *
 * Authorization primitives: abilities (verbs like 'view', 'create', 'update',
 * 'delete'), resource policies, and the Gate that resolves them against a user.
 */

export interface PolicyUser {
  id: string | number;
  role?: string;
  permissions?: string[];
  [key: string]: any;
}

/** An ability check returns true (allowed), false (denied), or undefined (defer). */
export type AbilityResult = boolean | undefined | null;

export interface Policy<Resource = any, User = PolicyUser> {
  view?(user: User, resource: Resource): AbilityResult;
  create?(user: User, resource?: Resource): AbilityResult;
  update?(user: User, resource: Resource): AbilityResult;
  delete?(user: User, resource: Resource): AbilityResult;
  restore?(user: User, resource: Resource): AbilityResult;
  forceDelete?(user: User, resource: Resource): AbilityResult;
  [ability: string]: ((user: User, resource?: any) => AbilityResult) | undefined;
}

/** Gate resolves an ability for a user against a policy or a global handler. */
export interface Gate<Resource = any, User = PolicyUser> {
  for(user: User | null): GateInstance<Resource, User>;
}

export interface GateInstance<Resource = any, User = PolicyUser> {
  allows(ability: string, resource?: Resource): boolean | Promise<boolean>;
  denies(ability: string, resource?: Resource): boolean | Promise<boolean>;
  any(abilities: string[], resource?: Resource): boolean | Promise<boolean>;
  none(abilities: string[], resource?: Resource): boolean | Promise<boolean>;
  inspect(ability: string, resource?: Resource): { allowed: boolean; reason?: string };
}

export interface PolicyOptions<Resource = any, User = PolicyUser> {
  /** Map resource type names to their Policy class. */
  policies: Record<string, new (...args: any[]) => Policy<Resource, User>>;
  /** Global abilities (e.g. 'admin') checked before resource policies. */
  abilities?: Record<string, (user: User, resource?: any) => AbilityResult>;
  /** When a user has no policy match, fall back to permission-based checks. */
  fallbackToPermissions?: boolean;
}
