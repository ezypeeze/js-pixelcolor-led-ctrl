import noble, { Characteristic, Peripheral, Service } from '@abandonware/noble'
import { LogLevel } from './enums.js'
import { delay, log } from './utils.js'

export type ExecuteCommandOptions = {
  withoutResponse?: boolean
  timeoutMs?: number
  waitForAck?: boolean
  packetDelay?: number
}

export type DeviceSessionOptions = {
  logHandler?: (level: LogLevel, context: string, message: string) => void
}

/**
 * Bluetooth Low Energy (BLE) UUIDs for the iPixel LED device
 */
export const BLE_SERVICE_UUID = '00fa'
export const BLE_WRITE_UUID = 'fa02'
export const BLE_NOTIFY_UUID = 'fa03'

export default class DeviceSession {
  private _targetDeviceName: string
  private _options: DeviceSessionOptions
  private _isConnecting: boolean
  private _peripheral?: Peripheral
  private _writeCharacteristic?: Characteristic
  private _notifyCharacteristic?: Characteristic
  private _ackResolver: ((value: Buffer) => void) | null = null
  log: (level: LogLevel, context: string, message: string) => void

  constructor(targetDeviceName: string, options: DeviceSessionOptions = {}) {
    this._targetDeviceName = targetDeviceName
    this._options = options
    this._isConnecting = false
    this.log = this._options.logHandler || log
  }

  /**
   * Check if connected
   */
  get isConnected(): boolean {
    return !!this._peripheral && this._peripheral.state === 'connected'
  }

  /**
   * Set ACK resolver for command responses
   */
  setAckResolver(resolver: ((value: Buffer) => void) | null): void {
    this._ackResolver = resolver
  }

  /**
   * Connect to the LED device
   */
  async connect(): Promise<void> {
    if (this.isConnected) {
      return
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        cleanup()
        reject(new Error(`Device ${this._targetDeviceName} not found within timeout`))
      }, 30000)

      const cleanup = () => {
        clearTimeout(timeout)
        noble.stopScanning()
        noble.removeListener('stateChange', onStateChange)
        noble.removeListener('discover', onDiscover)
      }

      const onStateChange = async (state: string) => {
        if (state === 'poweredOn') {
          this.log(
            LogLevel.Trace,
            'CONNECTION',
            `Starting scan for device: ${this._targetDeviceName}...`
          )
          noble.startScanning([], false)
        } else {
          cleanup()
          reject(new Error('Bluetooth is not powered on'))
        }
      }

      const onDiscover = async (peripheral: Peripheral) => {
        if (peripheral.advertisement.localName === this._targetDeviceName && !this._isConnecting) {
          this._isConnecting = true
          cleanup()
          this._peripheral = peripheral

          this.log(
            LogLevel.Trace,
            'CONNECTION',
            `Found device: ${peripheral.advertisement.localName} (${peripheral.id}). Connecting...`
          )

          try {
            await this._setupConnection(peripheral)
            resolve()
          } catch (error) {
            reject(error)
          }
        }
      }

      noble.on('stateChange', onStateChange)
      noble.on('discover', onDiscover)

      // If noble is already powered on, start scanning immediately
      if (noble._state === 'poweredOn') {
        this.log(
          LogLevel.Trace,
          'CONNECTION',
          `Starting scan for device: ${this._targetDeviceName}...`
        )
        noble.startScanning([], false)
      }
    })
  }

  /**
   * Disconnect from the device
   */
  async disconnect(): Promise<void> {
    if (this._peripheral) {
      // Unsubscribe from notifications
      if (this._notifyCharacteristic) {
        try {
          await new Promise<void>(resolve => {
            this._notifyCharacteristic!.unsubscribe((error: unknown) => {
              if (error) this.log(LogLevel.Warn, 'CONNECTION', 'Unsubscribe failed: ' + error)
              resolve()
            })
          })
        } catch (e) {
          this.log(LogLevel.Warn, 'CONNECTION', 'Error unsubscribing: ' + e)
        }
      }

      return new Promise(resolve => {
        this._peripheral?.disconnect(() => {
          this.log(LogLevel.Info, 'CONNECTION', 'Disconnected.')
          resolve()
        })
      })
    }
  }

  /**
   * Executes a command to the device (supports both simple single-buffer and complex multi-packet commands)
   * @param data - Single buffer or array of buffers to send
   * @param description - Description for logging
   * @param options - Command options
   */
  async executeCommand(
    data: Buffer | Buffer[],
    description: string = '',
    options: ExecuteCommandOptions = {}
  ): Promise<void> {
    const {
      packetDelay = 20,
      timeoutMs = 5000,
      waitForAck = false,
      withoutResponse = true,
    } = options

    await this.connect()

    // Handle simple single buffer case
    if (Buffer.isBuffer(data)) {
      return new Promise((resolve, reject) => {
        if (description) {
          this.log(LogLevel.Info, 'CMD', `${description}=Sending command`)
          this.log(LogLevel.Trace, 'CMD', `TX: ${data.toString('hex')}`)
        }

        // Setup ACK promise if needed
        let ackPromise: Promise<unknown> | undefined
        if (waitForAck && this._notifyCharacteristic) {
          ackPromise = new Promise<unknown>(ackResolve => {
            this.setAckResolver(ackResolve)
          })
        }

        // Set timeout
        const effectiveTimeout = withoutResponse && !waitForAck ? 500 : timeoutMs

        const timeoutHandle = setTimeout(() => {
          this._ackResolver = null
          this.log(LogLevel.Warn, 'CMD', `${description}=Timeout waiting for ACK`)
          resolve()
        }, effectiveTimeout)

        this._writeCharacteristic!.write(data, withoutResponse, async (error: string) => {
          if (error) {
            clearTimeout(timeoutHandle)
            this.log(LogLevel.Error, 'CMD', `${description}=Failed: ${error}`)
            reject(error)
            return
          }

          if (waitForAck && this._notifyCharacteristic) {
            try {
              await ackPromise
              clearTimeout(timeoutHandle)
              this.log(LogLevel.Info, 'CMD', `${description}=Success`)
              await delay(50)
              resolve()
            } catch (e) {
              clearTimeout(timeoutHandle)
              reject(e)
            }
          } else {
            clearTimeout(timeoutHandle)
            this.log(LogLevel.Info, 'CMD', `${description}=Success`)
            resolve()
          }
        })
      })
    }

    // Handle complex multi-packet case
    const packets = data

    if (description) {
      this.log(LogLevel.Info, 'CMD', `${description}=Sending command (${packets.length} packets)`)
    }

    // Setup ACK promise if needed
    let ackPromise: Promise<unknown> | undefined
    if (waitForAck && this._notifyCharacteristic) {
      ackPromise = new Promise<unknown>(ackResolve => {
        this.setAckResolver(ackResolve)
      })
    }

    // Send all packets
    for (let i = 0; i < packets.length; i++) {
      const packet = packets[i]

      this.log(
        LogLevel.Trace,
        'CMD',
        `TX Packet ${i + 1}/${packets.length}: ${packet.toString('hex')}`
      )

      await new Promise<void>((resolve, reject) => {
        this._writeCharacteristic!.write(packet, false, (error: string) => {
          if (error) {
            this.log(LogLevel.Error, 'CMD', `Packet ${i + 1} failed: ${error}`)
            reject(new Error(error))
          } else {
            resolve()
          }
        })
      })

      // Delay between packets
      if (i < packets.length - 1) {
        await delay(packetDelay)
      }
    }

    // Wait for ACK if needed
    if (ackPromise) {
      try {
        const timeoutPromise = new Promise<void>((_, reject) =>
          setTimeout(() => {
            this.setAckResolver(null)
            reject(new Error('ACK timeout'))
          }, timeoutMs)
        )
        await Promise.race([ackPromise, timeoutPromise])
        this.log(LogLevel.Info, 'CMD', `${description}=Success`)
      } catch (e: any) {
        this.log(LogLevel.Warn, 'CMD', `${description}=ACK failed: ${e.message}`)
        throw e
      }
    } else {
      this.log(LogLevel.Info, 'CMD', `${description}=Sent`)
    }
  }

  /**
   * Clear EEPROM
   */
  async clear(): Promise<void> {
    const buffer = Buffer.from([4, 0, 3, 0x80])

    await this.executeCommand(buffer, 'Clear EEPROM', {
      timeoutMs: 5000,
      waitForAck: true,
      withoutResponse: true,
    })
  }

  /**
   * Internal method to setup BLE connection
   */
  private async _setupConnection(peripheral: Peripheral): Promise<void> {
    return new Promise((resolve, reject) => {
      peripheral.connect((error: unknown) => {
        if (error) return reject(error)
        this.log(
          LogLevel.Info,
          'CONNECTION',
          `Connected to ${peripheral?.advertisement.localName}.`
        )

        peripheral.discoverServices([], (error: unknown, services: Service[]) => {
          if (error) return reject(error)

          const targetService = services.find(s => s.uuid === BLE_SERVICE_UUID)

          if (!targetService) {
            return reject(new Error(`Service ${BLE_SERVICE_UUID} not found`))
          }

          targetService.discoverCharacteristics(
            [],
            async (error: string, characteristics: Characteristic[]) => {
              if (error) return reject(error)

              this._writeCharacteristic = characteristics.find(c => c.uuid === BLE_WRITE_UUID)
              this._notifyCharacteristic = characteristics.find(c => c.uuid === BLE_NOTIFY_UUID)

              if (!this._writeCharacteristic) {
                return reject(new Error(`Write Characteristic (${BLE_WRITE_UUID}) not found`))
              }

              if (this._notifyCharacteristic) {
                this.log(LogLevel.Trace, 'CONNECTION', 'Subscribing to notifications...')
                await new Promise<void>(resolveNotify => {
                  this._notifyCharacteristic!.subscribe((error: string) => {
                    if (error) {
                      this.log(
                        LogLevel.Error,
                        'CONNECTION',
                        `Error subscribing to notifications: ${error}`
                      )
                    } else {
                      this.log(
                        LogLevel.Trace,
                        'CONNECTION',
                        `Subscribed to notifications on ${BLE_NOTIFY_UUID}`
                      )
                    }
                    resolveNotify()
                  })
                })

                this._notifyCharacteristic.on('data', (data: Buffer) => {
                  this._handleNotification(data)
                })

                await delay(500)
              }

              this.log(LogLevel.Info, 'CONNECTION', 'Ready to send commands.')
              resolve()
            }
          )
        })
      })
    })
  }

  /**
   * Handle incoming notifications
   */
  private _handleNotification(data: Buffer): void {
    if (this._ackResolver) {
      this._ackResolver(data)
      this._ackResolver = null
    }
  }
}
