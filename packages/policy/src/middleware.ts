/**
 * @kt/policy — Kt middleware
 *
 * Authorization middleware for Kt route handlers. Requires `req.user` to be set
 * (by @kt/auth) and a `Gate` attached to `req.gate`.
 *
 * Usage:
 *   router.post('/posts/:id', can('update', 'Post'), (req, res) => { ... });
 *   // resource is loaded from req._params.id or req.body
 */

import { KtRequest, KtResponse, ForbiddenError, UnauthorizedError } from '@kt/core';
import type { GateInstance, PolicyUser } from './types.js';

export interface CanMiddlewareOptions {
  /** JSON responses (401/403) vs redirect. Default true. */
  json?: boolean;
  /** Redirect path when denied. */
  redirectTo?: string;
  /** How to resolve the resource: 'params' | 'body' | 'custom'. Default 'params'. */
  source?: 'params' | 'body' | 'custom';
  /** Custom resource resolver: (req) => resource. Used when source === 'custom'. */
  resolveResource?: (req: KtRequest) => any;
}

/** Require the user to be allowed `ability` on the resource. */
export function can(
  ability: string,
  resourceTypeOrOptions: string | CanMiddlewareOptions = 'params',
  opts?: CanMiddlewareOptions
) {
  let resourceType: string | undefined;
  let options: CanMiddlewareOptions = {};

  if (typeof resourceTypeOrOptions === 'string') {
    resourceType = resourceTypeOrOptions;
    options = opts ?? {};
  } else {
    options = resourceTypeOrOptions;
  }

  const json = options.json ?? true;
  const source = options.source ?? 'params';

  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const user = (req as any).user;
    if (!user) {
      if (json) throw new UnauthorizedError('Authentication required');
      res.redirect(options.redirectTo ?? '/login', 302);
      return;
    }

    const gate: GateInstance | undefined = (req as any).gate;
    if (!gate) {
      throw new Error('Gate not attached to request (use gateMiddleware)');
    }

    // Resolve the resource. For `update`/`delete`, the resource id is in params/body.
    let resource: any = undefined;
    if (source === 'custom' && options.resolveResource) {
      resource = options.resolveResource(req);
    } else if (source === 'params') {
      const id = req._params?.id ?? req.input()?.id;
      resource = { id, [resourceType ?? 'resource']: true };
      (resource as any).policyName = resourceType;
    } else if (source === 'body') {
      resource = req.input();
      (resource as any).policyName = resourceType;
    }

    const allowed = await gate.allows(ability, resource);
    if (!allowed) {
      if (json) {
        throw new ForbiddenError(`This action is unauthorized: ${ability}`);
      }
      res.redirect(options.redirectTo ?? '/', 302);
      return;
    }

    await next();
  };
}

/** Require the user to be allowed ANY of the given abilities. */
export function canAny(
  abilities: string[],
  resourceType: string = 'params',
  opts: CanMiddlewareOptions = {}
) {
  const json = opts.json ?? true;
  const source = opts.source ?? 'params';
  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const user = (req as any).user;
    if (!user) {
      if (json) throw new UnauthorizedError('Authentication required');
      res.redirect(opts.redirectTo ?? '/login', 302);
      return;
    }

    const gate: GateInstance | undefined = (req as any).gate;
    if (!gate) throw new Error('Gate not attached to request (use gateMiddleware)');

    let resource: any = undefined;
    if (source === 'custom' && opts.resolveResource) {
      resource = opts.resolveResource(req);
    } else if (source === 'params') {
      const id = req._params?.id ?? req.input()?.id;
      resource = { id, policyName: resourceType };
    } else if (source === 'body') {
      resource = req.input();
      (resource as any).policyName = resourceType;
    }

    const allowed = await gate.any(abilities, resource);
    if (!allowed) {
      if (json) throw new ForbiddenError(`This action is unauthorized`);
      res.redirect(opts.redirectTo ?? '/', 302);
      return;
    }
    await next();
  };
}

/** Require the user to be allowed NONE of the given abilities. */
export function cannot(
  ability: string,
  resourceType: string = 'params',
  opts: CanMiddlewareOptions = {}
) {
  const json = opts.json ?? true;
  const source = opts.source ?? 'params';
  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const user = (req as any).user;
    if (!user) {
      if (json) throw new UnauthorizedError('Authentication required');
      res.redirect(opts.redirectTo ?? '/login', 302);
      return;
    }

    const gate: GateInstance | undefined = (req as any).gate;
    if (!gate) throw new Error('Gate not attached to request (use gateMiddleware)');

    let resource: any = undefined;
    if (source === 'custom' && opts.resolveResource) {
      resource = opts.resolveResource(req);
    } else if (source === 'params') {
      const id = req._params?.id ?? req.input()?.id;
      resource = { id, policyName: resourceType };
    } else if (source === 'body') {
      resource = req.input();
      (resource as any).policyName = resourceType;
    }

    const allowed = await gate.allows(ability, resource);
    if (allowed) {
      if (json) throw new ForbiddenError(`This action is forbidden`);
      res.redirect(opts.redirectTo ?? '/', 302);
      return;
    }
    await next();
  };
}

/** Attach a Gate instance to every request. Register as global middleware. */
export function gateMiddleware<Resource = any, User = PolicyUser>(gate: any) {
  return async (req: KtRequest, _res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const user = (req as any).user ?? null;
    (req as any).gate = gate.for(user);
    await next();
  };
}

export type { GateInstance };

