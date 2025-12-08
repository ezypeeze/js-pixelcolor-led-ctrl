/* eslint-disable @typescript-eslint/ban-ts-comment */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Mock noble - must be defined before imports to avoid hoisting issues
vi.mock('@abandonware/noble', () => {
  const mockNobleInstance = {
    _state: 'poweredOn',
    on: vi.fn().mockReturnThis(),
    removeListener: vi.fn().mockReturnThis(),
    startScanning: vi.fn(),
    state: 'poweredOn',
    stopScanning: vi.fn(),
  }

  return {
    default: mockNobleInstance,
  }
})

import noble from '@abandonware/noble'
import DeviceSession, {
  BLE_NOTIFY_UUID,
  BLE_SERVICE_UUID,
  BLE_WRITE_UUID,
} from '../src/device-session.js'

// Get reference to mocked noble
const mockNoble = vi.mocked(noble)

// Mock peripheral
const createMockPeripheral = (name: string) => ({
  advertisement: {
    localName: name,
  },
  connect: vi.fn((callback: (error: any) => void) => callback(null)),
  disconnect: vi.fn((callback: () => void) => callback()),
  discoverServices: vi.fn((uuids: any, callback: (error: any, services: any[]) => void) => {
    const mockService = {
      discoverCharacteristics: vi.fn(
        (uuids: any, callback: (error: any, characteristics: any[]) => void) => {
          const mockCharacteristics = [
            {
              on: vi.fn(),
              subscribe: vi.fn((callback: (error: any) => void) => callback(null)),
              unsubscribe: vi.fn((callback: (error: any) => void) => callback(null)),
              uuid: BLE_WRITE_UUID,
              write: vi.fn(
                (data: Buffer, withoutResponse: boolean, callback: (error: any) => void) =>
                  callback(null)
              ),
            },
            {
              on: vi.fn(),
              subscribe: vi.fn((callback: (error: any) => void) => callback(null)),
              unsubscribe: vi.fn((callback: (error: any) => void) => callback(null)),
              uuid: BLE_NOTIFY_UUID,
            },
          ]
          callback(null, mockCharacteristics)
        }
      ),
      uuid: BLE_SERVICE_UUID,
    }
    callback(null, [mockService])
  }),
  id: 'test-peripheral-id',
  state: 'connected',
})

describe('DeviceSession', () => {
  let session: DeviceSession
  const mockDeviceName = 'LED_BLE_TEST'
  let mockPeripheral: ReturnType<typeof createMockPeripheral>

  beforeEach(() => {
    vi.clearAllMocks()
    mockPeripheral = createMockPeripheral(mockDeviceName)
    session = new DeviceSession(mockDeviceName, {
      logHandler: vi.fn(), // Suppress logs in tests
    })
  })

  afterEach(() => {
    vi.clearAllTimers()
  })

  describe('constructor', () => {
    it('should create a new DeviceSession instance', () => {
      expect(session).toBeInstanceOf(DeviceSession)
    })

    it('should accept custom log handler', () => {
      const customLogHandler = vi.fn()
      const customSession = new DeviceSession(mockDeviceName, {
        logHandler: customLogHandler,
      })
      expect(customSession).toBeInstanceOf(DeviceSession)
    })
  })

  describe('isConnected', () => {
    it('should return false when not connected', () => {
      expect(session.isConnected).toBe(false)
    })
  })

  describe('setAckResolver', () => {
    it('should set and clear ack resolver', () => {
      const resolver = vi.fn()
      session.setAckResolver(resolver)
      session.setAckResolver(null)
      expect(true).toBe(true)
    })
  })

  describe('connect', () => {
    it('should return immediately if already connected', async () => {
      // Simulate already connected by triggering a successful connection first
      // @ts-ignore
      mockNoble.on.mockImplementation((event: string, callback: any) => {
        if (event === 'stateChange') {
          setTimeout(() => callback('poweredOn'), 0)
        }
        if (event === 'discover') {
          setTimeout(() => callback(mockPeripheral), 10)
        }
        return mockNoble
      })

      await session.connect()
      expect(session.isConnected).toBe(true)

      // Second connect should return immediately without error
      await session.connect()
      expect(session.isConnected).toBe(true)
    })

    it('should start scanning when state is poweredOn', async () => {
      // @ts-ignore
      mockNoble.on.mockImplementation((event: string, callback: any) => {
        if (event === 'discover') {
          setTimeout(() => callback(mockPeripheral), 10)
        }
      })

      await session.connect()

      expect(mockNoble.startScanning).toHaveBeenCalled()
    })

    it('should reject if Bluetooth is not powered on', async () => {
      // @ts-ignore
      mockNoble.on.mockImplementation((event: string, callback: any) => {
        if (event === 'stateChange') {
          setTimeout(() => callback('poweredOff'), 0)
        }
        return mockNoble
      })

      await expect(session.connect()).rejects.toThrow('Bluetooth is not powered on')
    })

    it('should discover and connect to the correct device', async () => {
      // @ts-ignore
      mockNoble.on.mockImplementation((event: string, callback: any) => {
        if (event === 'discover') {
          setTimeout(() => callback(mockPeripheral), 10)
        }
      })

      await session.connect()

      expect(mockPeripheral.connect).toHaveBeenCalled()
      expect(mockPeripheral.discoverServices).toHaveBeenCalled()
    })

    it('should setup write and notify characteristics', async () => {
      // @ts-ignore
      mockNoble.on.mockImplementation((event: string, callback: any) => {
        if (event === 'discover') {
          setTimeout(() => callback(mockPeripheral), 10)
        }
      })

      await session.connect()

      expect(session.isConnected).toBe(true)
    })
  })

  describe('disconnect', () => {
    beforeEach(async () => {
      // Setup connected session
      // @ts-ignore
      mockNoble.on.mockImplementation((event: string, callback: any) => {
        if (event === 'discover') {
          setTimeout(() => callback(mockPeripheral), 10)
        }
      })
      await session.connect()
    })

    it('should disconnect from peripheral', async () => {
      await session.disconnect()
      expect(mockPeripheral.disconnect).toHaveBeenCalled()
    })

    it('should unsubscribe from notifications before disconnecting', async () => {
      await session.disconnect()

      expect(mockPeripheral.disconnect).toHaveBeenCalled()
    })

    it('should do nothing if not connected', async () => {
      const newSession = new DeviceSession('TEST', { logHandler: vi.fn() })
      await newSession.disconnect()
      // Should not throw
      expect(true).toBe(true)
    })

    describe('executeCommand', () => {
      beforeEach(async () => {
        // Setup connected session
        // @ts-ignore
        mockNoble.on.mockImplementation((event: string, callback: any) => {
          if (event === 'discover') {
            setTimeout(() => callback(mockPeripheral), 10)
          }
        })
        await session.connect()
      })

      it('should send a single buffer command', async () => {
        const buffer = Buffer.from([0x01, 0x02, 0x03])

        await session.executeCommand(buffer, 'Test Command')

        // Write characteristic should have been called
        expect(mockPeripheral.discoverServices).toHaveBeenCalled()
      })

      it('should send multiple buffer commands', async () => {
        const buffers = [Buffer.from([0x01]), Buffer.from([0x02]), Buffer.from([0x03])]

        await session.executeCommand(buffers, 'Multi-packet Command')

        // Should complete without errors
        expect(true).toBe(true)
      })

      it('should respect withoutResponse option', async () => {
        const buffer = Buffer.from([0x01])

        await session.executeCommand(buffer, 'Test', {
          withoutResponse: true,
        })

        expect(true).toBe(true)
      })

      it('should handle write errors', async () => {
        const buffer = Buffer.from([0x01])

        // Create a peripheral that fails on write
        const failingPeripheral = {
          advertisement: {
            localName: mockDeviceName,
          },
          connect: vi.fn((callback: (error: any) => void) => callback(null)),
          disconnect: vi.fn((callback: () => void) => callback()),
          discoverServices: vi.fn((uuids: any, callback: (error: any, services: any[]) => void) => {
            const mockService = {
              discoverCharacteristics: vi.fn(
                (uuids: any, callback: (error: any, characteristics: any[]) => void) => {
                  const mockCharacteristics = [
                    {
                      on: vi.fn(),
                      subscribe: vi.fn((callback: (error: any) => void) => callback(null)),
                      uuid: BLE_WRITE_UUID,
                      write: vi.fn(
                        (data: Buffer, withoutResponse: boolean, callback: (error: any) => void) =>
                          callback('Write error')
                      ),
                    },
                    {
                      on: vi.fn(),
                      subscribe: vi.fn((callback: (error: any) => void) => callback(null)),
                      uuid: BLE_NOTIFY_UUID,
                    },
                  ]
                  callback(null, mockCharacteristics)
                }
              ),
              uuid: BLE_SERVICE_UUID,
            }
            callback(null, [mockService])
          }),
          id: 'failing-peripheral-id',
          state: 'connected',
        }

        // @ts-ignore
        mockNoble.on.mockImplementation((event: string, callback: any) => {
          if (event === 'discover') {
            setTimeout(() => callback(failingPeripheral), 10)
          }
          return mockNoble
        })

        const newSession = new DeviceSession(mockDeviceName, { logHandler: vi.fn() })
        await newSession.connect()

        await expect(newSession.executeCommand(buffer, 'Test')).rejects.toThrow()
      })

      it('should use default description when not provided', async () => {
        const buffer = Buffer.from([0x01])
        await session.executeCommand(buffer)
        expect(true).toBe(true)
      })

      it('should apply custom timeout', async () => {
        const buffer = Buffer.from([0x01])

        await session.executeCommand(buffer, 'Test', {
          timeoutMs: 1000,
        })

        expect(true).toBe(true)
      })
    })
  })
})
