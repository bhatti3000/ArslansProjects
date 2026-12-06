
import os from "node:os";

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

export async function getCpuUsage(): Promise<number> {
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
