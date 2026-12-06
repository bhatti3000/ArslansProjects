
import os from "node:os";

export function getMemoryUsage() {
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();

  const usedMemory = totalMemory - freeMemory;

  const memoryUsage = (usedMemory / totalMemory) * 100;

  return {
    totalMemory,
    freeMemory,
    usedMemory,
    memoryUsage: Number(memoryUsage.toFixed(2)),
  };
}
