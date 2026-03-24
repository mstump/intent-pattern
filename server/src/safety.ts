import { IntentName, IntentParamSchemas } from "./schemas.js";
import type { IntentName as IntentNameType } from "./schemas.js";

// ── Gate 1: Schema validation ──
// Reject malformed intents — validates intent name and params against Zod schemas.

export function validateIntent(
  intent: string,
  params: Record<string, unknown>
): { valid: true; intent: IntentNameType; params: Record<string, unknown> }
  | { valid: false; error: string } {

  const nameResult = IntentName.safeParse(intent);
  if (!nameResult.success) {
    return { valid: false, error: `Unknown intent: "${intent}"` };
  }

  const schema = IntentParamSchemas[nameResult.data];
  const paramsResult = schema.safeParse(params);
  if (!paramsResult.success) {
    return {
      valid: false,
      error: `Invalid params for "${intent}": ${paramsResult.error.issues.map((i) => i.message).join(", ")}`,
    };
  }

  return { valid: true, intent: nameResult.data, params: paramsResult.data as Record<string, unknown> };
}

// ── Gate 2: Permission check ──
// Enforce business rules on what the agent is allowed to do.

interface PermissionContext {
  intent: IntentNameType;
  params: Record<string, unknown>;
  todoCount: number;
}

export function checkPermissions(ctx: PermissionContext): { allowed: true } | { allowed: false; reason: string } {
  // Example rule: agent cannot create more than 50 todos
  if (ctx.intent === "add_todo" && ctx.todoCount >= 50) {
    return { allowed: false, reason: "Todo limit reached (max 50)" };
  }

  return { allowed: true };
}

// ── Gate 3: UI policy engine ──
// Determine which intents require user approval before execution.

const ALWAYS_APPROVE: IntentNameType[] = [];
const AUTO_EXECUTE: IntentNameType[] = [];

export function resolvePolicy(intent: IntentNameType): { requiresApproval: boolean } {
  if (AUTO_EXECUTE.includes(intent)) {
    return { requiresApproval: false };
  }
  if (ALWAYS_APPROVE.includes(intent)) {
    return { requiresApproval: true };
  }

  // Default: all mutating intents require approval
  return { requiresApproval: true };
}
