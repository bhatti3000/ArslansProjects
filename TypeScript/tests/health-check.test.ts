
import { describe, it, expect } from "vitest";
import { evaluateHealth } from "../src/health-check.js";

describe("System Health Check", () => {

  it("should return Healthy below 70%", () => {
    expect(evaluateHealth("CPU", 40).status).toBe("Healthy");
  });

  it("should return Healthy at 69.99%", () => {
    expect(evaluateHealth("CPU", 69.99).status).toBe("Healthy");
  });

  it("should return Warning at 70%", () => {
    expect(evaluateHealth("CPU", 70).status).toBe("Warning");
  });

  it("should return Warning at 85%", () => {
    expect(evaluateHealth("RAM", 85).status).toBe("Warning");
  });

  it("should return Warning at 90%", () => {
    expect(evaluateHealth("RAM", 90).status).toBe("Warning");
  });

  it("should return Critical above 90%", () => {
    expect(evaluateHealth("CPU", 90.01).status).toBe("Critical");
  });

  it("should return Critical at 95%", () => {
    expect(evaluateHealth("RAM", 95).status).toBe("Critical");
  });

});
