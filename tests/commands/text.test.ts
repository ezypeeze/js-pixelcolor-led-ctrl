import { beforeEach, describe, expect, it, vi } from 'vitest'
import TextCommand from '../../src/commands/text.js'

vi.mock('canvas', () => ({
  createCanvas: vi.fn(() => ({
    getContext: vi.fn(() => ({
      fillRect: vi.fn(),
      fillStyle: '',
      fillText: vi.fn(),
      font: '',
      getImageData: vi.fn(() => ({
        data: new Uint8ClampedArray(256),
        height: 16,
        width: 16,
      })),
      measureText: vi.fn(() => ({ width: 10 })),
    })),
  })),
}))

vi.mock('../../src/commands/device-info.js', () => ({
  default: class MockDeviceInfoCommand {
    execute = vi.fn().mockResolvedValue({ height: 16, width: 64 })
  },
}))

describe('TextCommand', () => {
  let mockSession: any
  let command: TextCommand

  beforeEach(() => {
    mockSession = {
      executeCommand: vi.fn().mockResolvedValue(undefined),
      log: vi.fn(),
    }
  })

  describe('validate', () => {
    it('should accept valid', () => {
      // Test all boundary values and valid scenarios
      const validCases = [
        { text: 'Hello' }, // Minimal valid
        { animation: 0, text: 'Test' }, // Min animation
        { animation: 7, text: 'Test' }, // Max animation
        { color: 'ff0000', text: 'Test' }, // Valid color
        { color: 'FFFFFF', text: 'Test' }, // Uppercase color
        { rainbowMode: 0, text: 'Test' }, // Min rainbow
        { rainbowMode: 9, text: 'Test' }, // Max rainbow
        { saveSlot: 0, text: 'Test' }, // Min save slot
        { saveSlot: 255, text: 'Test' }, // Max save slot
        { speed: 0, text: 'Test' }, // Min speed
        { speed: 100, text: 'Test' }, // Max speed
        { text: 'a' }, // Min text length
        { text: 'a'.repeat(500) }, // Max text length
        { bgColor: null, text: 'Test' }, // No bg color
        { bgColor: '000000', text: 'Test' }, // Valid bg color
        {
          animation: 3,
          bgColor: '00ff00',
          color: 'ff0000',
          rainbowMode: 5,
          saveSlot: 10,
          speed: 50,
          text: 'Test',
        }, // All valid
      ]

      validCases.forEach(options => {
        command = new TextCommand(options, mockSession)
        expect(() => command.validate()).not.toThrow()
      })
    })

    it('should reject style', () => {
      // Test all invalid scenarios
      const invalidCases = [
        { expected: 'Text length must be between 1 and 500', options: { text: '' } }, // Empty text
        { expected: 'Text length must be between 1 and 500', options: { text: 'a'.repeat(501) } }, // Too long
        { expected: 'Animation must be between 0 and 7', options: { animation: -1, text: 'Test' } }, // Animation too low
        { expected: 'Animation must be between 0 and 7', options: { animation: 8, text: 'Test' } }, // Animation too high
        { expected: 'Speed must be between 0 and 100', options: { speed: -1, text: 'Test' } }, // Speed too low
        { expected: 'Speed must be between 0 and 100', options: { speed: 101, text: 'Test' } }, // Speed too high
        {
          expected: 'Rainbow mode must be between 0 and 9',
          options: { rainbowMode: -1, text: 'Test' },
        }, // Rainbow too low
        {
          expected: 'Rainbow mode must be between 0 and 9',
          options: { rainbowMode: 10, text: 'Test' },
        }, // Rainbow too high
        {
          expected: 'Save slot must be between 0 and 255',
          options: { saveSlot: -1, text: 'Test' },
        }, // Slot too low
        {
          expected: 'Save slot must be between 0 and 255',
          options: { saveSlot: 256, text: 'Test' },
        }, // Slot too high
        {
          expected: 'Color must be 6-character hex string',
          options: { color: 'invalid', text: 'Test' },
        }, // Invalid color
        {
          expected: 'Color must be 6-character hex string',
          options: { color: 'fff', text: 'Test' },
        }, // Short color
        {
          expected: 'Color must be 6-character hex string',
          options: { color: 'fffffff', text: 'Test' },
        }, // Long color
        {
          expected: 'Color must be 6-character hex string',
          options: { color: 'gggggg', text: 'Test' },
        }, // Non-hex color
        {
          expected: 'Background color must be 6-character hex string',
          options: { bgColor: 'xyz', text: 'Test' },
        }, // Invalid bg
        {
          expected: 'Background color must be 6-character hex string',
          options: { bgColor: '00', text: 'Test' },
        }, // Short bg
      ]

      invalidCases.forEach(({ expected, options }) => {
        command = new TextCommand(options, mockSession)
        expect(() => command.validate()).toThrow(expected)
      })
    })
  })

  describe('execute', () => {
    it('should execute command', async () => {
      command = new TextCommand({ text: 'Hello' }, mockSession)
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalled()
    })

    it('should execute command with custom options', async () => {
      const options = {
        animation: 2,
        color: 'ff0000',
        speed: 50,
        text: 'Test',
      }
      command = new TextCommand(options, mockSession)
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalled()
    })
  })
})
