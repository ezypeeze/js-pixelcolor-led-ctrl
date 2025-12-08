import { beforeEach, describe, expect, it, vi } from 'vitest'
import BrightnessCommand from '../../src/commands/brightness.js'

vi.mock('../../src/device-session.js')

describe('BrightnessCommand', () => {
  let mockSession: any
  let command: BrightnessCommand

  beforeEach(() => {
    mockSession = {
      executeCommand: vi.fn().mockResolvedValue(undefined),
      log: vi.fn(),
    }
  })

  describe('validate', () => {
    it('should accept valid', () => {
      command = new BrightnessCommand({ level: 0 }, mockSession)
      expect(() => command.validate()).not.toThrow()

      command = new BrightnessCommand({ level: 100 }, mockSession)
      expect(() => command.validate()).not.toThrow()
    })

    it('should reject invalid', () => {
      command = new BrightnessCommand({ level: -1 }, mockSession)
      expect(() => command.validate()).toThrow()

      command = new BrightnessCommand({ level: 101 }, mockSession)
      expect(() => command.validate()).toThrow()
    })
  })

  describe('execute', () => {
    it('should execute command', async () => {
      command = new BrightnessCommand({ level: 75 }, mockSession)
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalledWith(
        expect.any(Buffer),
        'Set Brightness 75%',
        expect.objectContaining({
          timeoutMs: 5000,
          waitForAck: true,
          withoutResponse: true,
        })
      )
    })
  })
})
