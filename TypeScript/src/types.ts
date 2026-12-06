
export interface SystemMetrics {
  cpuUsage: number;
  totalMemory: number;
  freeMemory: number;
  memoryUsage: number;
}

export type HealthStatus =
  | "Healthy"
  | "Warning"
  | "Critical";

export interface HealthCheck {
  resource: string;
  usage: number;
  status: HealthStatus;
}
