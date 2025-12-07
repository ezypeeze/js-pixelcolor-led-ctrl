import DeviceSession from "../device-session.js";
import { LogLevel } from "../enums.js";
import { delay } from "../utils.js";
import BaseCommand from "./base.js";

export type PowerCommandOptions = {
  on: boolean;
};

export default class PowerCommand extends BaseCommand {
  private _options: PowerCommandOptions;

  constructor(options: PowerCommandOptions, deviceSession: DeviceSession) {
    super(deviceSession);
    this._options = options;
  }

  name = "Power ON/OFF";

  async execute(): Promise<void> {
    if (!this._options.on) {
      // When turning off, clear display first to stop animations
      try {
        await this.session.clear();
        await delay(100);
      } catch (error: any) {
        this.session.log(LogLevel.Trace, "POWER", `Failed to clear display: ${error.message}`);
      }
    }

    const buffer = Buffer.from([5, 0, 7, 1, this._options.on ? 1 : 0]);

    // When turning off, wait for ACK to ensure command is processed before disconnect
    await this.session.executeCommand(buffer, `Power ${this._options.on ? "ON" : "OFF"}`, {
      timeoutMs: 5000,
      waitForAck: true,
      withoutResponse: !this._options.on,
    });

    // Only delay when turning on
    if (this._options.on) {
      await delay(1500);
    }
  }
}
