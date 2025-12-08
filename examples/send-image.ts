import path from 'path'
import { fileURLToPath } from 'url'
import Controller from '../src/controller.js'
import { ResizeMethod } from '../src/enums.js'
import { delay, scanDevices } from '../src/utils.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const devices = await scanDevices()
console.log(
  'Found devices:',
  devices.map(d => d.advertisement.localName)
)

const controller = new Controller(devices.map(d => d.advertisement.localName)[0])

await controller.connect()
await controller.powerOn()
await controller.sendImage({
  imagePath: path.resolve(__dirname, 'sample-image.png'),
  resizeMethod: ResizeMethod.FIT,
})

await delay(5000)

await controller.clear()

await delay(5000)

await controller.powerOff()
await controller.disconnect()
