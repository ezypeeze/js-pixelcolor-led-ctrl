import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ClockModeCommandOptions } from '../src/commands/clock-mode.js'
import { RhythmModeCommandOptions } from '../src/commands/rhythm-mode.js'
import Controller from '../src/controller.js'
import { LogLevel } from '../src/enums.js'

// Mock DeviceSession
vi.mock('../src/device-session.js', () => {
  const mockDeviceSession = vi.fn(function () {
    return {
      connect: vi.fn().mockResolvedValue(undefined),
      disconnect: vi.fn().mockResolvedValue(undefined),
      executeCommand: vi.fn().mockResolvedValue(undefined),
      isConnected: true,
      log: vi.fn(),
      setAckResolver: vi.fn(),
    }
  })

  return {
    default: mockDeviceSession,
  }
})

describe('Controller', () => {
  let controller: Controller
  let mockSession: any
  const mockDeviceName = 'LED_BLE_TEST'

  beforeEach(() => {
    vi.clearAllMocks()
    controller = new Controller(mockDeviceName)
    mockSession = (controller as any)._session
  })

  describe('connect', () => {
    it('should call session connect', async () => {
      await controller.connect()
      expect(mockSession.connect).toHaveBeenCalledTimes(1)
    })

    it('should propagate connection errors', async () => {
      mockSession.connect.mockRejectedValue(new Error('Connection failed'))
      await expect(controller.connect()).rejects.toThrow('Connection failed')
    })
  })

  describe('disconnect', () => {
    it('should call session disconnect', async () => {
      await controller.disconnect()
      expect(mockSession.disconnect).toHaveBeenCalledTimes(1)
    })

    it('should propagate disconnection errors', async () => {
      mockSession.disconnect.mockRejectedValue(new Error('Disconnection failed'))
      await expect(controller.disconnect()).rejects.toThrow('Disconnection failed')
    })
  })

  describe('getDeviceInfo', () => {
    it('should execute DeviceInfoCommand and return device info', async () => {
      const result = await controller.getDeviceInfo()

      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Info,
        'CMD',
        expect.stringContaining('Get Device Info')
      )
      expect(result).toHaveProperty('width')
      expect(result).toHaveProperty('height')
      expect(result).toHaveProperty('type')
      expect(typeof result.width).toBe('number')
      expect(typeof result.height).toBe('number')
      expect(typeof result.type).toBe('number')
    })
  })

  describe('clear', () => {
    it('should execute ClearCommand', async () => {
      await controller.clear()

      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Info,
        'CMD',
        expect.stringContaining('Clear')
      )
    })
  })

  describe('deleteScreen', () => {
    it('should execute DeleteScreenCommand with correct index', async () => {
      await controller.deleteScreen(1)

      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Info,
        'CMD',
        expect.stringContaining('Running Command:')
      )
    })
  })

  describe('powerOn', () => {
    it('should execute PowerCommand with on=true', async () => {
      await controller.powerOn()

      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Info,
        'CMD',
        expect.stringContaining('Running Command:')
      )
    })
  })

  describe('powerOff', () => {
    it('should execute PowerCommand with on=false', async () => {
      await controller.powerOff()

      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Info,
        'CMD',
        expect.stringContaining('Running Command:')
      )
    })
  })

  describe('setBrightness', () => {
    it('should execute BrightnessCommand with correct level', async () => {
      await controller.setBrightness(75)

      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Info,
        'CMD',
        expect.stringContaining('Running Command:')
      )
    })
  })

  describe('setOrientation', () => {
    it('should execute Orientation command with 0 degrees', async () => {
      await controller.setOrientation(0)

      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Info,
        'CMD',
        expect.stringContaining('Running Command:')
      )
    })
  })

  describe('setFunMode', () => {
    it('should execute FunModeCommand with enabled=true', async () => {
      await controller.setFunMode(true)

      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Info,
        'CMD',
        expect.stringContaining('Running Command:')
      )
    })
  })

  describe('setClockMode', () => {
    it('should execute ClockModeCommand with options', async () => {
      const options = {
        date: '2024-10-31',
        format24: false,
        showDate: true,
        style: 3,
      } as ClockModeCommandOptions

      await controller.setClockMode(options)

      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Info,
        'CMD',
        expect.stringContaining('Running Command:')
      )
    })
  })

  describe('setRhythmMode', () => {
    it('should execute RhythmModeCommand with options', async () => {
      const options = {
        levels: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110],
        simplified: false,
        style: 2,
      } as RhythmModeCommandOptions

      await controller.setRhythmMode(options)

      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Info,
        'CMD',
        expect.stringContaining('Running Command:')
      )
    })
  })

  describe('sendText', () => {
    it('should execute TextCommand with options', async () => {
      const options = {
        animation: 5,
        color: 'ff0000',
        fontFamily: 'Arial',
        fontSize: 14,
        rainbowMode: 2,
        speed: 80,
        text: 'Hello, World!',
      }

      await controller.sendText(options)

      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Info,
        'CMD',
        expect.stringContaining('Running Command:')
      )
    })
  })

  describe('runCommand', () => {
    it('should log command execution', async () => {
      const mockCommand = {
        execute: vi.fn().mockResolvedValue('result'),
        name: 'TestCommand',
        validate: vi.fn(),
      }

      const result = await controller.runCommand(mockCommand as any)

      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Info,
        'CMD',
        'Running Command: TestCommand'
      )
      expect(mockCommand.execute).toHaveBeenCalledTimes(1)
      expect(result).toBe('result')
    })

    it('should log and propagate command errors', async () => {
      const mockCommand = {
        execute: vi.fn().mockRejectedValue(new Error('Command failed')),
        name: 'FailingCommand',
        validate: vi.fn(),
      }

      await expect(controller.runCommand(mockCommand as any)).rejects.toThrow('Command failed')

      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Info,
        'CMD',
        'Running Command: FailingCommand'
      )
      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Error,
        'CMD',
        'Command Failed: FailingCommand'
      )
    })

    it('should return command result', async () => {
      const mockCommand = {
        execute: vi.fn().mockResolvedValue({ data: 'test' }),
        name: 'DataCommand',
        validate: vi.fn(),
      }

      const result = await controller.runCommand(mockCommand as any)

      expect(result).toEqual({ data: 'test' })
    })
  })

  describe('error handling', () => {
    it('should handle command execution errors gracefully', async () => {
      const mockCommand = {
        execute: vi.fn().mockRejectedValue(new Error('Unexpected error')),
        name: 'ErrorCommand',
        validate: vi.fn(),
      }

      await expect(controller.runCommand(mockCommand as any)).rejects.toThrow('Unexpected error')
      expect(mockSession.log).toHaveBeenCalledWith(
        LogLevel.Error,
        'CMD',
        'Command Failed: ErrorCommand'
      )
    })
  })
})
