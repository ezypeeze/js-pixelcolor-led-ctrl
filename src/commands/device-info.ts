import DeviceSession from '../device-session.js'
import { LogLevel } from '../enums.js'
import BaseCommand from './base.js'

export type DeviceInfoProps = {
  width: number
  height: number
  type: number
}

/**
 * Device type mapping (from pypixelcolor)
 */
export const DEVICE_TYPE_MAP: Record<number, number> = {
  128: 0, // 0x80 -> Type 0 (64x64)
  129: 2, // 0x81 -> Type 2 (32x32)
  130: 4, // 0x82 -> Type 4 (32x16)
  131: 3, // 0x83 -> Type 3 (64x16)
  132: 1, // 0x84 -> Type 1 (96x16)
  133: 5, // 0x85 -> Type 5 (64x20)
  134: 6, // 0x86 -> Type 6 (128x32)
  135: 7, // 0x87 -> Type 7 (144x16)
}

/**
 * LED size mapping (width, height) based on device type
 */
export const LED_SIZE_MAP: Record<number, [number, number]> = {
  0: [64, 64],
  1: [96, 16],
  2: [32, 32],
  3: [64, 16],
  4: [32, 16],
  5: [64, 20],
  6: [128, 32],
  7: [144, 16],
  8: [192, 16],
  9: [48, 24],
  10: [64, 32],
  11: [96, 32],
  12: [128, 32],
  13: [96, 32],
  14: [160, 32],
  15: [192, 32],
  16: [256, 32],
  17: [320, 32],
  18: [384, 32],
  19: [448, 32],
}

export default class DeviceInfoCommand extends BaseCommand<DeviceInfoProps> {
  constructor(deviceSession: DeviceSession) {
    super(deviceSession)
  }

  name = 'Get Device Info'

  async execute(): Promise<DeviceInfoProps> {
    return new Promise(resolve => {
      const now = new Date()
      const h = now.getHours()
      const m = now.getMinutes()
      const s = now.getSeconds()

      const buffer = Buffer.from([8, 0, 1, 0x80, h, m, s, 0])
      let resolved = false

      const responseHandler = (data: Buffer) => {
        if (resolved) return
        resolved = true
        clearTimeout(timeoutHandle)
        this.session.setAckResolver(null)

        this.session.log(LogLevel.Trace, 'DEVICEINFO', `RX: ${data.toString('hex')}`)
        if (data.length >= 5) {
          const typeByte = data[4]
          const ledType = DEVICE_TYPE_MAP[typeByte] ?? 0
          const [width, height] = LED_SIZE_MAP[ledType] ?? [32, 32]

          const deviceInfo = { height, type: ledType, width }
          this.session.log(
            LogLevel.Info,
            'DEVICEINFO',
            `Detected: ${width}x${height} (Type ${ledType}, Byte ${typeByte})`
          )
          resolve(deviceInfo)
        } else {
          this.session.log(
            LogLevel.Warn,
            'DEVICEINFO',
            `Received unexpected data length: ${data.length}`
          )
          resolve({ height: 32, type: 2, width: 32 })
        }
      }

      const timeoutHandle = setTimeout(() => {
        if (resolved) return
        resolved = true
        this.session.setAckResolver(null)
        this.session.log(
          LogLevel.Warn,
          'DEVICEINFO',
          'Timeout waiting for response. Using default 32x32.'
        )
        resolve({ height: 32, type: 2, width: 32 })
      }, 2000)

      this.session.setAckResolver(responseHandler)

      this.session
        .executeCommand(buffer, 'Get Device Info', {
          timeoutMs: 2000,
          waitForAck: false,
          withoutResponse: false,
        })
        .catch(error => {
          if (resolved) return
          resolved = true
          clearTimeout(timeoutHandle)
          this.session.log(LogLevel.Error, 'DEVICEINFO', `Write failed: ${error}`)
          this.session.setAckResolver(null)
          resolve({ height: 32, type: 2, width: 32 })
        })
    })
  }
}
