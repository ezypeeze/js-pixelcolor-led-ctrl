import DeviceSession from '../device-session.js'

export default abstract class BaseComman<T = void> {
  protected session: DeviceSession

  constructor(DeviceSession: DeviceSession) {
    this.session = DeviceSession
  }

  abstract name: string
  abstract execute(): Promise<T>
  validate(): void {}
}
