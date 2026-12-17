export { GateImpl as Gate } from './Gate.js';
export { PolicyClass as Policy } from './Policy.js';
export {
  can,
  canAny,
  cannot,
  gateMiddleware,
  type CanMiddlewareOptions,
  type GateInstance,
} from './middleware.js';
export type {
  PolicyUser,
  AbilityResult,
  GateInstance as GateInstanceType,
  PolicyOptions,
} from './types.js';
