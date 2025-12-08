import DeviceSession from '../device-session.js'
import BaseCommand from './base.js'

export type OrientationCommandOptions = {
  angle: number
}

export default class Orientation extends BaseCommand {
  private _options: OrientationCommandOptions

  constructor(options: OrientationCommandOptions, deviceSession: DeviceSession) {
    super(deviceSession)
    this._options = options
  }

  name = 'Orientation Change'

  async execute(): Promise<void> {
    const buffer = Buffer.from([5, 0, 6, 0x80, this._options.angle / 90])
    await this.session.executeCommand(buffer, `Set Orientation ${this._options.angle}°`, {
      timeoutMs: 5000,
      waitForAck: true,
      withoutResponse: true,
    })
  }

  validate(): void {
    if (this._options.angle % 90 !== 0) {
      throw new Error('Orientation angle must be a multiple of 90')
    }
  }
}
