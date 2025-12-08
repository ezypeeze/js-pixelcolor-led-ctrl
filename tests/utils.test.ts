/* eslint-disable @typescript-eslint/ban-ts-comment */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LogLevel } from '../src/enums.js'
import { delay, getEnumKeyByValue, scanDevices } from '../src/utils.js'
import type { Peripheral } from '@abandonware/noble'

// Mock noble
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

const mockNoble = vi.mocked(noble)

describe('Utils', () => {
  describe('delay', () => {
    it('should delay execution for specified milliseconds', async () => {
      const start = Date.now()
      await delay(100)
      const elapsed = Date.now() - start
      expect(elapsed).toBeGreaterThanOrEqual(95) // Allow small variance
      expect(elapsed).toBeLessThan(150)
    })
  })

  describe('getEnumKeyByValue', () => {
    it('should return the correct enum key for a given value', () => {
      const key = getEnumKeyByValue(LogLevel, LogLevel.Info)
      expect(key).toBe('Info')
    })

    it('should return undefined for non-existent value', () => {
      const key = getEnumKeyByValue(LogLevel, 999)
      expect(key).toBeUndefined()
    })

    it('should work with different enum types', () => {
      const TestEnum = {
        First: 1,
        Second: 2,
        Third: 3,
      }
      const key = getEnumKeyByValue(TestEnum, 2)
      expect(key).toBe('Second')
    })
  })

  describe('scanDevices', () => {
    const createMockPeripheral = (name: string): Partial<Peripheral> => ({
      advertisement: {
        localName: name,
      } as any,
      id: `mock-${name}`,
      state: 'disconnected' as any,
    })

    beforeEach(() => {
      vi.clearAllMocks()
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('should scan and return devices matching default predicate', async () => {
      const mockPeripheral1 = createMockPeripheral('LED_BLE_Device1')
      const mockPeripheral2 = createMockPeripheral('LED_BLE_Device2')
      const mockPeripheral3 = createMockPeripheral('OTHER_Device')

      // @ts-ignore
      mockNoble.on.mockImplementation((event: string, callback: any) => {
        if (event === 'stateChange') {
          setTimeout(() => callback('poweredOn'), 0)
        }
        if (event === 'discover') {
          setTimeout(() => {
            callback(mockPeripheral1)
            callback(mockPeripheral2)
            callback(mockPeripheral3)
          }, 10)
        }
        return mockNoble
      })

      const scanPromise = scanDevices()

      // Advance timers to trigger callbacks
      await vi.advanceTimersByTimeAsync(20)
      await vi.advanceTimersByTimeAsync(10000)

      const devices = await scanPromise

      expect(devices).toHaveLength(2)
      expect(devices[0]).toEqual(mockPeripheral1)
      expect(devices[1]).toEqual(mockPeripheral2)
      expect(mockNoble.startScanning).toHaveBeenCalled()
      expect(mockNoble.stopScanning).toHaveBeenCalled()
    })

    it('should use custom predicate', async () => {
      const mockPeripheral1 = createMockPeripheral('Custom_Device')
      const mockPeripheral2 = createMockPeripheral('LED_BLE_Device')

      // @ts-ignore
      mockNoble.on.mockImplementation((event: string, callback: any) => {
        if (event === 'stateChange') {
          setTimeout(() => callback('poweredOn'), 0)
        }
        if (event === 'discover') {
          setTimeout(() => {
            callback(mockPeripheral1)
            callback(mockPeripheral2)
          }, 10)
        }
        return mockNoble
      })

      const customPredicate = (p: Partial<Peripheral>) =>
        p.advertisement?.localName?.startsWith('Custom_') ?? false

      const scanPromise = scanDevices(customPredicate)

      await vi.advanceTimersByTimeAsync(20)
      await vi.advanceTimersByTimeAsync(10000)

      const devices = await scanPromise

      expect(devices).toHaveLength(1)
      expect(devices[0]).toEqual(mockPeripheral1)
    })

    it('should respect custom timeout', async () => {
      const mockPeripheral = createMockPeripheral('LED_BLE_Device')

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

      const scanPromise = scanDevices(undefined, 5000)

      await vi.advanceTimersByTimeAsync(20)
      await vi.advanceTimersByTimeAsync(5000)

      const devices = await scanPromise

      expect(devices).toHaveLength(1)
      expect(mockNoble.stopScanning).toHaveBeenCalled()
    })

    it('should reject when Bluetooth is not powered on', async () => {
      // @ts-ignore
      mockNoble.on.mockImplementation((event: string, callback: any) => {
        if (event === 'stateChange') {
          setTimeout(() => callback('poweredOff'), 0)
        }
        return mockNoble
      })

      const scanPromise = scanDevices()

      // Need to handle the rejection before advancing timers
      const expectRejection = expect(scanPromise).rejects.toThrow('Bluetooth is not powered on')

      await vi.advanceTimersByTimeAsync(10)

      await expectRejection
    })

    it('should handle predicate errors gracefully', async () => {
      const mockPeripheral = createMockPeripheral('LED_BLE_Device')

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

      const errorPredicate = () => {
        throw new Error('Predicate error')
      }

      const scanPromise = scanDevices(errorPredicate)

      await vi.advanceTimersByTimeAsync(20)
      await vi.advanceTimersByTimeAsync(10000)

      const devices = await scanPromise

      // Should not crash and return empty array
      expect(devices).toHaveLength(0)
    })

    it('should cleanup listeners on completion', async () => {
      // @ts-ignore
      mockNoble.on.mockImplementation((event: string, callback: any) => {
        if (event === 'stateChange') {
          setTimeout(() => callback('poweredOn'), 0)
        }
        return mockNoble
      })

      const scanPromise = scanDevices()

      await vi.advanceTimersByTimeAsync(10)
      await vi.advanceTimersByTimeAsync(10000)

      await scanPromise

      expect(mockNoble.removeListener).toHaveBeenCalledWith('stateChange', expect.any(Function))
      expect(mockNoble.removeListener).toHaveBeenCalledWith('discover', expect.any(Function))
    })

    it('should return empty array when no devices found', async () => {
      // @ts-ignore
      mockNoble.on.mockImplementation((event: string, callback: any) => {
        if (event === 'stateChange') {
          setTimeout(() => callback('poweredOn'), 0)
        }
        return mockNoble
      })

      const scanPromise = scanDevices()

      await vi.advanceTimersByTimeAsync(10)
      await vi.advanceTimersByTimeAsync(10000)

      const devices = await scanPromise

      expect(devices).toHaveLength(0)
      expect(devices).toEqual([])
    })
  })
})
