import noble, { Peripheral } from '@abandonware/noble'
import chalk from 'chalk'
import { LogLevel } from './enums.js'

const DefaultScanDevicePredicate = (peripheral: Peripheral): boolean => {
  const deviceName = peripheral.advertisement.localName
  return deviceName ? deviceName.startsWith('LED_BLE_') : false
}

export function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export function getEnumKeyByValue<T extends { [index: string]: unknown }>(
  enumObj: T,
  value: unknown
): keyof T | undefined {
  return (Object.keys(enumObj) as Array<keyof T>).find(key => enumObj[key] === value)
}

export function log(level: LogLevel, context: string, message: string): void {
  const levelName = getEnumKeyByValue(LogLevel, level) ?? 'U'
  let prefix = `[${levelName}:${context}]:`

  switch (level) {
    case LogLevel.Error:
      prefix = chalk.bgRed(prefix)
      break
    case LogLevel.Warn:
      prefix = chalk.bgYellow(prefix)
      break
    case LogLevel.Info:
      prefix = chalk.bgCyan(prefix)
      break
    case LogLevel.Trace:
      prefix = chalk.bgMagenta(prefix)
      break
    default:
      prefix = prefix
  }

  console.log(`${prefix} ${message}`)
}

export function scanDevices(
  predicate = DefaultScanDevicePredicate,
  timeoutMs = 10000
): Promise<Peripheral[]> {
  return new Promise((resolve, reject) => {
    const foundDevices: Peripheral[] = []

    const cleanup = () => {
      try {
        clearTimeout(timeoutHandle)
        noble.stopScanning()
        noble.removeListener('stateChange', onStateChange)
        noble.removeListener('discover', onDiscover)
      } catch (error) {
        console.error('Cleanup error:', error)
      }
    }

    const onStateChange = (state: string) => {
      try {
        if (state === 'poweredOn') {
          noble.startScanning([], false)
        } else {
          cleanup()
          reject(new Error('Bluetooth is not powered on'))
        }
      } catch (error) {
        cleanup()
        reject(error)
      }
    }

    const onDiscover = (peripheral: Peripheral) => {
      try {
        if (predicate(peripheral)) {
          foundDevices.push(peripheral)
        }
      } catch (error) {
        console.error('Error in predicate:', error)
      }
    }

    const timeoutHandle = setTimeout(() => {
      try {
        cleanup()
        resolve(foundDevices)
      } catch (error) {
        reject(error)
      }
    }, timeoutMs)

    try {
      noble.on('stateChange', onStateChange)
      noble.on('discover', onDiscover)
    } catch (error) {
      cleanup()
      reject(error)
    }
  })
}
