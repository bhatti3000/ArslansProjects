
import { getCpuUsage } from "./cpu-monitor.js";
import { getMemoryUsage } from "./memory-monitor.js";
import { evaluateHealth } from "./health-check.js";

async function main(): Promise<void> {
  const cpuUsage = await getCpuUsage();
  const memory = getMemoryUsage();

  const cpuHealth = evaluateHealth("CPU", cpuUsage);
  const memoryHealth = evaluateHealth("RAM", memory.memoryUsage);

  console.log("\n================================");
  console.log("       SYSTEM HEALTH MONITOR");
  console.log("================================");

  console.log(`CPU Usage: ${cpuHealth.usage}%`);
  console.log(`CPU Status: ${cpuHealth.status}`);

  console.log("--------------------------------");

  console.log(`RAM Usage: ${memoryHealth.usage}%`);
  console.log(`RAM Status: ${memoryHealth.status}`);

  console.log("--------------------------------");

  console.log(`Total RAM: ${(memory.totalMemory / 1024 ** 3).toFixed(2)} GB`);
  console.log(`Used RAM: ${(memory.usedMemory / 1024 ** 3).toFixed(2)} GB`);
  console.log(`Free RAM: ${(memory.freeMemory / 1024 ** 3).toFixed(2)} GB`);

  console.log("================================");
}

main().catch((error: unknown) => {
  console.error("System monitoring failed:", error);
  process.exitCode = 1;
});
