import BaseCommand from './commands/base.js'
import BrightnessCommand from './commands/brightness.js'
import ClearCommand from './commands/clear.js'
import ClockModeCommand, { ClockModeCommandOptions } from './commands/clock-mode.js'
import DeleteScreenCommand from './commands/delete-screen.js'
import DeviceInfoCommand, { DeviceInfoProps } from './commands/device-info.js'
import FunModeCommand from './commands/fun-mode.js'
import ImageCommand, { ImageCommandOptions } from './commands/image.js'
import Orientation from './commands/orientation.js'
import PowerCommand from './commands/power.js'
import RhythmModeCommand, { RhythmModeCommandOptions } from './commands/rhythm-mode.js'
import TextCommand, { TextCommandOptions } from './commands/text.js'
import DeviceSession from './device-session.js'
import { LogLevel } from './enums.js'

export type ControllerOptions = {
  logHandler?: (level: LogLevel, context: string, message: string) => void
}

export default class Controller {
  private _session: DeviceSession
  private _options: ControllerOptions

  constructor(targetDeviceName: string, options: ControllerOptions = {}) {
    this._options = options
    this._session = new DeviceSession(targetDeviceName, {
      logHandler: this._options.logHandler,
    })
  }

  /**
   * Connect to the LED device
   */
  async connect(): Promise<void> {
    return this._session.connect()
  }

  /**
   * Disconnect from the device
   */
  async disconnect(): Promise<void> {
    return this._session.disconnect()
  }

  /**
   * Get device information (dimensions and type)
   */
  getDeviceInfo(): Promise<DeviceInfoProps> {
    const cmd = new DeviceInfoCommand(this._session)
    return this.runCommand(cmd)
  }

  /**
   * Clear EEPROM
   */
  async clear(): Promise<void> {
    const cmd = new ClearCommand(this._session)
    await this.runCommand(cmd)
  }

  async deleteScreen(screenIndex: number): Promise<void> {
    const cmd = new DeleteScreenCommand({ screenIndex }, this._session)
    await this.runCommand(cmd)
  }

  /**
   * Powers on the device
   */
  async powerOn(): Promise<void> {
    const cmd = new PowerCommand({ on: true }, this._session)
    await this.runCommand(cmd)
  }

  /**
   * Powers on the device
   */
  async powerOff(): Promise<void> {
    const cmd = new PowerCommand({ on: false }, this._session)
    await this.runCommand(cmd)
  }

  /**
   * Set brightness level
   * @param {number} level - Brightness 0-100
   */
  async setBrightness(level: number): Promise<void> {
    const cmd = new BrightnessCommand({ level }, this._session)
    await this.runCommand(cmd)
  }

  /**
   * Set display orientation
   * @param {number} orientation - 0-3 (0=normal, 1=90°, 2=180°, 3=270°)
   */
  async setOrientation(orientation: number): Promise<void> {
    const cmd = new Orientation({ angle: orientation * 90 }, this._session)
    await this.runCommand(cmd)
  }

  /**
   * Sets fun mode
   * @param {boolean} enabled
   */
  async setFunMode(enabled: boolean): Promise<void> {
    const cmd = new FunModeCommand({ enabled }, this._session)
    await this.runCommand(cmd)
  }

  /**
   * Set clock mode
   * @param {ClockModeCommandOptions} options
   */
  async setClockMode(options: ClockModeCommandOptions): Promise<void> {
    const cmd = new ClockModeCommand(options, this._session)
    await this.runCommand(cmd)
  }

  /**
   * Set rhythm mode (music visualizer)
   * @param {RhythmModeCommandOptions} options
   */
  async setRhythmMode(options: RhythmModeCommandOptions): Promise<void> {
    const cmd = new RhythmModeCommand(options, this._session)
    await this.runCommand(cmd)
  }

  /**
   * Send text to display
   * @param {TextCommandOptions} options
   */
  async sendText(options: TextCommandOptions): Promise<void> {
    const command = new TextCommand(options, this._session)
    await this.runCommand(command)
  }

  /**
   * Send image to display
   * @param {ImageCommandOptions} options
   */
  async sendImage(options: ImageCommandOptions): Promise<void> {
    const command = new ImageCommand(options, this._session)
    await this.runCommand(command)
  }

  /**
   * Runs a command
   * @param {BaseCommand} command
   */
  async runCommand<T = void>(command: BaseCommand<T>): Promise<T> {
    try {
      command.validate()
    } catch (error) {
      this._session.log(LogLevel.Error, 'CMD', `Command Validation Failed: ${command.name}`)
      throw error
    }

    try {
      this._session.log(LogLevel.Info, 'CMD', `Running Command: ${command.name}`)
      return await command.execute()
    } catch (error) {
      this._session.log(LogLevel.Error, 'CMD', `Command Failed: ${command.name}`)
      throw error
    }
  }
}
