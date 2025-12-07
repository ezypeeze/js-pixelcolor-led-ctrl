import noble, { Peripheral } from "@abandonware/noble";
import chalk from "chalk";
import { LogLevel } from "./enums.js";

export function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function getEnumKeyByValue<T extends { [index: string]: unknown }>(
  enumObj: T,
  value: unknown
): keyof T | undefined {
  return (Object.keys(enumObj) as Array<keyof T>).find(key => enumObj[key] === value);
}

export function log(level: LogLevel, context: string, message: string): void {
  const levelName = getEnumKeyByValue(LogLevel, level) ?? "U";
  let prefix = `[${levelName}:${context}]:`;

  switch (level) {
    case LogLevel.Error:
      prefix = chalk.bgRed(prefix);
      break;
    case LogLevel.Warn:
      prefix = chalk.bgYellow(prefix);
      break;
    case LogLevel.Info:
      prefix = chalk.bgCyan(prefix);
      break;
    case LogLevel.Trace:
      prefix = chalk.bgMagenta(prefix);
      break;
    default:
      prefix = prefix;
  }

  console.log(`${prefix} ${message}`);
}

export function scanDeviceByNamePattern(pattern = /LED\_BLE\_.*/): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const foundDevices: string[] = [];
    const timeoutMs = 10000;

    const cleanup = () => {
      clearTimeout(timeoutHandle);
      noble.reset();
      noble.removeListener("stateChange", onStateChange);
      noble.removeListener("discover", onDiscover);
    };

    const onStateChange = (state: string) => {
      if (state === "poweredOn") {
        noble.startScanning([], false);
      } else {
        cleanup();
        reject(new Error("Bluetooth is not powered on"));
      }
    };

    const onDiscover = (peripheral: Peripheral) => {
      const deviceName = peripheral.advertisement.localName;
      if (deviceName && pattern.test(deviceName)) {
        foundDevices.push(deviceName);
      }
    };

    const timeoutHandle = setTimeout(() => {
      noble.stopScanning(() => {
        cleanup();
        resolve(foundDevices);
      });
    }, timeoutMs);

    noble.on("stateChange", onStateChange);
    noble.on("discover", onDiscover);
  });
}
