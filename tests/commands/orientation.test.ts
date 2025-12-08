import { beforeEach, describe, expect, it, vi } from 'vitest'
import Orientation from '../../src/commands/orientation.js'

describe('Orientation', () => {
  let mockSession: any
  let command: Orientation

  beforeEach(() => {
    mockSession = {
      executeCommand: vi.fn().mockResolvedValue(undefined),
      log: vi.fn(),
    }
  })

  describe('validate', () => {
    it('should accept valid', () => {
      command = new Orientation({ angle: 0 }, mockSession)
      expect(() => command.validate()).not.toThrow()
      command = new Orientation({ angle: 90 }, mockSession)
      expect(() => command.validate()).not.toThrow()
      command = new Orientation({ angle: 180 }, mockSession)
      expect(() => command.validate()).not.toThrow()
      command = new Orientation({ angle: 270 }, mockSession)
      expect(() => command.validate()).not.toThrow()
    })

    it('should reject invalid', () => {
      command = new Orientation({ angle: 45 }, mockSession)
      expect(() => command.validate()).toThrow('Orientation angle must be a multiple of 90')
      command = new Orientation({ angle: 135 }, mockSession)
      expect(() => command.validate()).toThrow('Orientation angle must be a multiple of 90')
    })
  })

  describe('execute', () => {
    it('should execute command', async () => {
      command = new Orientation({ angle: 0 }, mockSession)
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalledWith(
        expect.any(Buffer),
        expect.stringContaining('Orientation'),
        expect.any(Object)
      )
    })
  })
})
