/**
 * @kt/policy — Gate
 *
 * Central authorization resolver. A Gate maps abilities to either global
 * handlers or resource-specific Policy instances, and resolves `allows` /
 * `denies` against a user.
 */

import type {
  GateInstance,
  Policy as PolicyType,
  PolicyUser,
  PolicyOptions,
  AbilityResult,
} from './types.js';
import { PolicyClass } from './Policy.js';

function coerceBoolean(value: AbilityResult): boolean {
  return Boolean(value);
}

type PolicyCtor<Resource = any, User = PolicyUser> = new (...args: any[]) => PolicyClass<Resource, User>;

export class GateImpl<Resource = any, User = PolicyUser> {
  private policies: Map<string, PolicyCtor<Resource, User>> = new Map();
  private abilities: Map<string, (user: User, resource?: any) => AbilityResult> = new Map();
  private fallbackToPermissions: boolean;

  constructor(options: PolicyOptions<Resource, User>) {
    for (const [name, PolicyClass] of Object.entries(options.policies)) {
      this.policies.set(name, PolicyClass as PolicyCtor<Resource, User>);
    }
    for (const [name, fn] of Object.entries(options.abilities ?? {})) {
      this.abilities.set(name, fn);
    }
    this.fallbackToPermissions = options.fallbackToPermissions ?? true;
  }

  for(user: PolicyUser | null): GateInstance {
    return new GateInstanceImpl(this, user);
  }

  registerPolicy(name: string, PolicyClass: PolicyCtor<Resource, User>): void {
    this.policies.set(name, PolicyClass);
  }

  defineAbility(name: string, fn: (user: User, resource?: any) => AbilityResult): void {
    this.abilities.set(name, fn);
  }

  getAbilities(): Map<string, (user: User, resource?: any) => AbilityResult> {
    return this.abilities;
  }

  getPolicies(): Map<string, PolicyCtor<Resource, User>> {
    return this.policies;
  }

  getFallbackToPermissions(): boolean {
    return this.fallbackToPermissions;
  }

  resolvePolicyForResource(resource: any): PolicyClass<Resource, User> | undefined {
    if (!resource) return undefined;
    const name = (resource as any).policyName ?? resource.constructor?.name;
    if (!name) return undefined;
    const PolicyClass = this.policies.get(name);
    if (!PolicyClass) return undefined;
    return new PolicyClass();
  }
}

class GateInstanceImpl implements GateInstance {
  private gate: GateImpl<any, any>;
  private user: PolicyUser | null;

  constructor(gate: GateImpl<any, any>, user: PolicyUser | null) {
    this.gate = gate;
    this.user = user;
  }

  async allows(ability: string, resource?: any): Promise<boolean> {
    // 1. Global ability handler
    const global = this.gate.getAbilities().get(ability);
    if (global) {
      const result = await this.safeCall(global, this.user, resource);
      if (result !== undefined) return coerceBoolean(result);
    }

    // 2. Resource policy
    const policy = this.gate.resolvePolicyForResource(resource);
    if (policy) {
      const method = (policy as any)[ability] as
        | ((user: PolicyUser, resource?: any) => AbilityResult)
        | undefined;
      if (method) {
        const result = await this.safeCall(method, this.user, resource);
        if (result !== undefined) return coerceBoolean(result);
      }
    }

    // 3. Fallback to user permissions
    if (this.gate.getFallbackToPermissions() && this.user) {
      const u = this.user as any;
      const perms = u.permissions ?? [];
      if (perms.includes(ability)) return true;
      if (u.role === 'admin') return true;
    }

    return false;
  }

  async denies(ability: string, resource?: any): Promise<boolean> {
    return !(await this.allows(ability, resource));
  }

  async any(abilities: string[], resource?: any): Promise<boolean> {
    for (const ability of abilities) {
      if (await this.allows(ability, resource)) return true;
    }
    return false;
  }

  async none(abilities: string[], resource?: any): Promise<boolean> {
    for (const ability of abilities) {
      if (await this.allows(ability, resource)) return false;
    }
    return true;
  }

  inspect(ability: string, resource?: any): { allowed: boolean; reason?: string } {
    const global = this.gate.getAbilities().get(ability);
    if (global) {
      try {
        const result = global(this.user as PolicyUser, resource);
        const resolved = this.resolveInspectResult(result);
        if (resolved !== undefined) {
          return { allowed: resolved, reason: resolved ? undefined : 'global ability denied' };
        }
      } catch {
        // fall through
      }
    }

    const policy = this.gate.resolvePolicyForResource(resource);
    if (policy) {
      const method = (policy as any)[ability] as
        | ((user: PolicyUser, resource?: any) => AbilityResult)
        | undefined;
      if (method) {
        try {
          const result = method(this.user as PolicyUser, resource);
          const resolved = this.resolveInspectResult(result);
          if (resolved !== undefined) {
            return { allowed: resolved, reason: resolved ? undefined : 'policy denied' };
          }
        } catch {
          // fall through
        }
      }
    }

    const u = this.user as any;
    const perms = u?.permissions ?? [];
    const allowed = perms.includes(ability) || u?.role === 'admin';
    return { allowed, reason: allowed ? undefined : 'no policy or permission granted' };
  }

  private async safeCall(
    fn: (user: PolicyUser, resource?: any) => AbilityResult,
    user: PolicyUser | null,
    resource?: any
  ): Promise<AbilityResult> {
    try {
      return await fn(user as PolicyUser, resource);
    } catch {
      return undefined;
    }
  }

  /**
   * Synchronously coerce a policy result for inspect(). Async policy methods
   * return a Promise here, which we cannot await — treat as defer (undefined).
   */
  private resolveInspectResult(result: AbilityResult): boolean | undefined {
    if (result === undefined || result === null) return undefined;
    if (result && typeof (result as any).then === 'function') return undefined;
    return coerceBoolean(result);
  }
}

export { GateImpl as Gate };
