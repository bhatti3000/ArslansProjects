
import type { HealthCheck, HealthStatus } from "./types.js";

export function evaluateHealth(
  resource: string,
  usage: number
): HealthCheck {

  let status: HealthStatus;

  if (usage > 90) {
    status = "Critical";
  } else if (usage >= 70) {
    status = "Warning";
  } else {
    status = "Healthy";
  }

  return {
    resource,
    usage,
    status
  };
}
