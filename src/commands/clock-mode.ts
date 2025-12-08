import DeviceSession from '../device-session.js'
import BaseCommand from './base.js'

export type ClockModeCommandOptions = {
  style: number
  showDate?: boolean
  format24?: boolean
  date: string
}

export default class ClockModeCommand extends BaseCommand {
  private _options: ClockModeCommandOptions

  constructor(options: ClockModeCommandOptions, deviceSession: DeviceSession) {
    super(deviceSession)
    this._options = options
  }

  name = 'Clock Mode Change'

  async execute(): Promise<void> {
    const dateBytes = Buffer.from(this._options.date, 'utf8')
    const dateLen = dateBytes.length
    const totalLen = 9 + dateLen

    const buffer = Buffer.alloc(totalLen)
    buffer.writeUInt8(totalLen, 0)
    buffer.writeUInt8(0, 1)
    buffer.writeUInt8(6, 2)
    buffer.writeUInt8(1, 3)
    buffer.writeUInt8(this._options.style, 4)
    buffer.writeUInt8(this._options.showDate ? 1 : 0, 5)
    buffer.writeUInt8(this._options.format24 ? 1 : 0, 6)
    buffer.writeUInt8(0, 7)
    buffer.writeUInt8(dateLen, 8)
    if (dateLen > 0) {
      dateBytes.copy(buffer, 9)
    }

    await this.session.executeCommand(buffer, `Set Clock Mode (Style ${this._options.style})`)
  }

  validate(): void {
    if (this._options.style < 1 || this._options.style > 11) {
      throw new Error('Style must be 1-11')
    }

    if (new Date(this._options.date).toString() === 'Invalid Date') {
      throw new Error('Date must be in YYYY-MM-DD format')
    }
  }
}
