import noble, { Peripheral } from '@abandonware/noble'
import { createCanvas } from 'canvas'
import chalk from 'chalk'
import { LogLevel, ResizeMethod } from './enums.js'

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

/**
 * Calculate CRC32 (little endian)
 */
export function crc32LE(buffer: Buffer): number {
  let crc = 0xffffffff

  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i]
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
    }
  }

  return (crc ^ 0xffffffff) >>> 0
}

/**
 * Resize and crop an image to fit target dimensions
 */
export function resizeAndCrop(img: any, targetWidth: number, targetHeight: number): any {
  const imgAspect = img.width / img.height
  const targetAspect = targetWidth / targetHeight

  let newWidth: number
  let newHeight: number

  if (imgAspect > targetAspect) {
    // Image is wider than target, fit by height and crop width
    newHeight = targetHeight
    newWidth = Math.floor(targetHeight * imgAspect)
  } else {
    // Image is taller than target, fit by width and crop height
    newWidth = targetWidth
    newHeight = Math.floor(targetWidth / imgAspect)
  }

  const tempCanvas = createCanvas(newWidth, newHeight)
  const tempCtx = tempCanvas.getContext('2d')
  tempCtx.drawImage(img, 0, 0, newWidth, newHeight)

  const canvas = createCanvas(targetWidth, targetHeight)
  const ctx = canvas.getContext('2d')

  const left = Math.floor((newWidth - targetWidth) / 2)
  const top = Math.floor((newHeight - targetHeight) / 2)

  ctx.drawImage(tempCanvas, left, top, targetWidth, targetHeight, 0, 0, targetWidth, targetHeight)

  return canvas
}

/**
 * Resize and fit an image within target dimensions with padding
 */
export function resizeAndFit(img: any, targetWidth: number, targetHeight: number): any {
  const imgAspect = img.width / img.height
  const targetAspect = targetWidth / targetHeight

  let newWidth: number
  let newHeight: number

  if (imgAspect > targetAspect) {
    // Image is wider than target, fit by width
    newWidth = targetWidth
    newHeight = Math.floor(targetWidth / imgAspect)
  } else {
    // Image is taller than target, fit by height
    newHeight = targetHeight
    newWidth = Math.floor(targetHeight * imgAspect)
  }

  const canvas = createCanvas(targetWidth, targetHeight)
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, targetWidth, targetHeight)

  // Calculate paste coordinates to center the image
  const pasteX = Math.floor((targetWidth - newWidth) / 2)
  const pasteY = Math.floor((targetHeight - newHeight) / 2)

  ctx.drawImage(img, 0, 0, img.width, img.height, pasteX, pasteY, newWidth, newHeight)

  return canvas
}

/**
 * Resize an image based on the specified method
 */
export function resizeImage(
  img: any,
  targetWidth: number,
  targetHeight: number,
  method: ResizeMethod
): any {
  if (method === ResizeMethod.CROP) {
    return resizeAndCrop(img, targetWidth, targetHeight)
  } else {
    return resizeAndFit(img, targetWidth, targetHeight)
  }
}
