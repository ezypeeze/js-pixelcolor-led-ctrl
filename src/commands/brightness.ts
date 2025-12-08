import DeviceSession from '../device-session.js'
import BaseCommand from './base.js'

export type BrightnessCommandOptions = {
  level: number
}

export default class BrightnessCommand extends BaseCommand {
  private _options: BrightnessCommandOptions

  constructor(options: BrightnessCommandOptions, deviceSession: DeviceSession) {
    super(deviceSession)
    this._options = options
  }

  name = 'Brightness Change'

  async execute(): Promise<void> {
    const buffer = Buffer.from([5, 0, 4, 0x80, this._options.level])
    await this.session.executeCommand(buffer, `Set Brightness ${this._options.level}%`, {
      timeoutMs: 5000,
      waitForAck: true,
      withoutResponse: true,
    })
  }

  validate(): void {
    if (this._options.level < 0 || this._options.level > 100) {
      throw new Error('Brightness level must be between 0 and 100')
    }
  }
}
