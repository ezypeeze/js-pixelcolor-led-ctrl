import DeviceSession from '../device-session.js'
import BaseCommand from './base.js'

export type RhythmModeCommandOptions = {
  style: number
  levels: number[]
  simplified?: boolean
}

export default class RhythmModeCommand extends BaseCommand {
  private _options: RhythmModeCommandOptions

  constructor(options: RhythmModeCommandOptions, deviceSession: DeviceSession) {
    super(deviceSession)
    this._options = options
  }

  name = 'Rhythm Mode Change'

  async execute(): Promise<void> {
    const buffer = this._options.simplified
      ? Buffer.from([6, 0, 0, 2, this._options.style, 0])
      : Buffer.from([16, 0, 1, 2, this._options.style, ...this._options.levels])
    await this.session.executeCommand(buffer, `Set Rhythm Mode (Style ${this._options.style})`, {
      timeoutMs: 5000,
      waitForAck: true,
      withoutResponse: true,
    })
  }

  validate(): void {
    if (this._options.style < 0 || this._options.style > 7) {
      throw new Error('Style must be 0-7')
    }
    if (this._options.levels.length !== 11) {
      throw new Error('Must provide 11 level values')
    }
  }
}
