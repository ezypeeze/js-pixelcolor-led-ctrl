import DeviceSession from "../device-session.js";
import BaseCommand from "./base.js";

export type FunModeCommandOptions = {
  enabled: boolean;
};

export default class FunModeCommand extends BaseCommand {
  private _options: FunModeCommandOptions;

  constructor(options: FunModeCommandOptions, deviceSession: DeviceSession) {
    super(deviceSession);
    this._options = options;
  }

  name = "Fun Mode Change";

  async execute(): Promise<void> {
    const buffer = Buffer.from([5, 0, 4, 1, this._options.enabled ? 1 : 0]);
    await this.session.executeCommand(buffer, `Fun Mode ${this._options.enabled ? "ON" : "OFF"}`);
  }
}
