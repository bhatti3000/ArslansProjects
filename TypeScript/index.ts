
import os from "node:os";

interface SystemMetrics {
  cpuUsage: number;
  totalMemory: number;
  freeMemory: number;
  memoryUsage: number;
}

function getCpuTimes() {
  return os.cpus().reduce(
    (result, cpu) => {
      const times = cpu.times;

      result.idle += times.idle;
      result.total +=
        times.user +
        times.nice +
        times.sys +
        times.idle +
        times.irq;

      return result;
    },
    { idle: 0, total: 0 }
  );
}

async function getCpuUsage(): Promise<number> {
  const start = getCpuTimes();

  await new Promise((resolve) => setTimeout(resolve, 1000));

  const end = getCpuTimes();

  const idleDifference = end.idle - start.idle;
  const totalDifference = end.total - start.total;

  if (totalDifference === 0) return 0;

  return Number(
    (100 * (1 - idleDifference / totalDifference)).toFixed(2)
  );
}

async function getSystemMetrics(): Promise<SystemMetrics> {
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();

  const cpuUsage = await getCpuUsage();

  const memoryUsage =
    ((totalMemory - freeMemory) / totalMemory) * 100;

  return {
    cpuUsage,
    totalMemory,
    freeMemory,
    memoryUsage: Number(memoryUsage.toFixed(2)),
  };
}

type HealthStatus = "Healthy" | "Warning" | "Critical";

interface HealthCheck {
  resource: string;
  usage: number;
  status: HealthStatus;
}

function evaluateHealth(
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


async function main(): Promise<void> {
  const metrics = await getSystemMetrics();

  const cpuHealth = evaluateHealth(
    "CPU",
    metrics.cpuUsage
  );

  const memoryHealth = evaluateHealth(
    "RAM",
    metrics.memoryUsage
  );

  console.log("\n================================");
  console.log("       SYSTEM HEALTH MONITOR");
  console.log("================================");

  console.log(`CPU Usage: ${cpuHealth.usage}%`);
  console.log(`CPU Status: ${cpuHealth.status}`);

  console.log("--------------------------------");

  console.log(`RAM Usage: ${memoryHealth.usage}%`);
  console.log(`RAM Status: ${memoryHealth.status}`);

  console.log("--------------------------------");

  console.log(
    `Total RAM: ${(metrics.totalMemory / 1024 ** 3).toFixed(2)} GB`
  );

  console.log(
    `Free RAM: ${(metrics.freeMemory / 1024 ** 3).toFixed(2)} GB`
  );

  console.log("================================");
}

main();
