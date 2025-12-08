import { beforeEach, describe, expect, it, vi } from 'vitest'
import ImageCommand from '../../src/commands/image.js'

vi.mock('fs', () => ({
  default: {
    existsSync: vi.fn((path: string) => {
      // Mock that test files exist
      return (
        path.includes('test-image.png') ||
        path.includes('test-image.jpg') ||
        path.includes('test-image.txt')
      )
    }),
    readFileSync: vi.fn(() => Buffer.from([0x89, 0x50, 0x4e, 0x47])), // PNG header
  },
  existsSync: vi.fn((path: string) => {
    return (
      path.includes('test-image.png') ||
      path.includes('test-image.jpg') ||
      path.includes('test-image.txt')
    )
  }),
  readFileSync: vi.fn(() => Buffer.from([0x89, 0x50, 0x4e, 0x47])),
}))

vi.mock('canvas', () => ({
  createCanvas: vi.fn(() => ({
    getContext: vi.fn(() => ({
      drawImage: vi.fn(),
      fillRect: vi.fn(),
      fillStyle: '',
    })),
    toBuffer: vi.fn(() => Buffer.from([0x89, 0x50, 0x4e, 0x47])),
  })),
  loadImage: vi.fn(() =>
    Promise.resolve({
      height: 16,
      width: 16,
    })
  ),
}))

vi.mock('../../src/commands/device-info.js', () => ({
  default: class MockDeviceInfoCommand {
    execute = vi.fn().mockResolvedValue({ height: 16, type: 3, width: 64 })
  },
}))

describe('ImageCommand', () => {
  let mockSession: any
  let command: ImageCommand

  beforeEach(() => {
    vi.clearAllMocks()
    mockSession = {
      executeCommand: vi.fn().mockResolvedValue(undefined),
      log: vi.fn(),
    }
  })

  describe('constructor', () => {
    it('should create instance with valid options', () => {
      command = new ImageCommand({ imagePath: 'test-image.png' }, mockSession)
      expect(command).toBeInstanceOf(ImageCommand)
      expect(command.name).toBe('Image')
    })
  })

  describe('validate', () => {
    it('should accept valid', () => {
      const validCases = [
        { imagePath: 'test-image.png' },
        { imagePath: 'test-image.jpg' },
        { imagePath: 'path/to/test-image.png' },
      ]

      validCases.forEach(options => {
        command = new ImageCommand(options, mockSession)
        expect(() => command.validate()).not.toThrow()
      })
    })

    it('should reject style', () => {
      const invalidCases = [
        {
          expected: 'Image path is required',
          options: { imagePath: '' },
        },
        {
          expected: 'Image file not found',
          options: { imagePath: 'non-existent.png' },
        },
        {
          expected: 'Unsupported image format',
          options: { imagePath: 'test-image.txt' },
        },
      ]

      invalidCases.forEach(({ expected, options }) => {
        command = new ImageCommand(options, mockSession)
        expect(() => command.validate()).toThrow(expected)
      })
    })
  })

  describe('execute', () => {
    it('should execute command', async () => {
      command = new ImageCommand({ imagePath: 'test-image.png' }, mockSession)
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalled()
      const calls = mockSession.executeCommand.mock.calls
      expect(calls[0][1]).toContain('Image Window')
    })

    it('should execute command with custom options', async () => {
      const { ResizeMethod } = await import('../../src/enums.js')
      command = new ImageCommand(
        {
          imagePath: 'test-image.jpg',
          resizeMethod: ResizeMethod.FIT,
        },
        mockSession
      )
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalled()
    })
  })
})
