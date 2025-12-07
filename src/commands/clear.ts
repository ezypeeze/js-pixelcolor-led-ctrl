import DeviceSession from "../device-session.js";
import BaseCommand from "./base.js";

export default class ClearCommand extends BaseCommand {
  constructor(deviceSession: DeviceSession) {
    super(deviceSession);
  }

  name = "Clear EEPROM";

  async execute(): Promise<void> {
    const buffer = Buffer.from([4, 0, 3, 0x80]);

    await this.session.executeCommand(buffer, "Clear EEPROM", {
      timeoutMs: 5000,
      waitForAck: true,
      withoutResponse: false,
    });
  }
}
