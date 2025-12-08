import DeviceSession from '../device-session.js'
import BaseCommand from './base.js'

export type DeleteScreenCommandOptions = {
  screenIndex: number
}

export default class DeleteScreenCommand extends BaseCommand {
  private _options: DeleteScreenCommandOptions

  constructor(options: DeleteScreenCommandOptions, deviceSession: DeviceSession) {
    super(deviceSession)
    this._options = options
  }

  name = 'Delete Screen'

  async execute(): Promise<void> {
    const buffer = Buffer.from([7, 0, 2, 1, 1, 0, this._options.screenIndex])
    await this.session.executeCommand(buffer, `Delete Screen ${this._options.screenIndex}`)
  }

  validate(): void {
    if (this._options.screenIndex < 0 || this._options.screenIndex > 255) {
      throw new Error('Index must be 0-255')
    }
  }
}
