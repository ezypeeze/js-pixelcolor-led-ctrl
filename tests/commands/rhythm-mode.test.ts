import { beforeEach, describe, expect, it, vi } from 'vitest'
import RhythmModeCommand from '../../src/commands/rhythm-mode.js'

describe('RhythmModeCommand', () => {
  let mockSession: any
  let command: RhythmModeCommand

  beforeEach(() => {
    mockSession = {
      executeCommand: vi.fn().mockResolvedValue(undefined),
      log: vi.fn(),
    }
  })

  describe('validate', () => {
    it('should accept valid', () => {
      const options = {
        levels: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110],
        style: 0,
      }
      command = new RhythmModeCommand(options, mockSession)
      expect(() => command.validate()).not.toThrow()
    })

    it('should reject style', () => {
      const options = {
        levels: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110],
        style: -1,
      }
      command = new RhythmModeCommand(options, mockSession)
      expect(() => command.validate()).toThrow('Style must be 0-7')
    })
  })

  describe('execute', () => {
    it('should execute command', async () => {
      const options = {
        levels: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110],
        style: 1,
      }
      command = new RhythmModeCommand(options, mockSession)
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalledWith(
        expect.any(Buffer),
        'Set Rhythm Mode (Style 1)',
        expect.objectContaining({
          timeoutMs: 5000,
          waitForAck: true,
          withoutResponse: true,
        })
      )

      const buffer = mockSession.executeCommand.mock.calls[0][0]
      expect(buffer[0]).toBe(16) // Non-simplified buffer length
      expect(buffer[4]).toBe(1) // Style
    })
  })
})
