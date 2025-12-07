import Controller from "../src/controller.js";
import { delay, scanDeviceByNamePattern } from "../src/utils.js";

const deviceName = await scanDeviceByNamePattern();
console.log("Found devices:", deviceName);

const controller = new Controller("LED_BLE_7DDC733C");

await controller.connect();
await controller.powerOn();
await controller.sendText({
  animation: 5,
  color: "ff0000", // Red text
  fontFamily: "Arial",
  fontSize: 14, // Recommended font size for 16px height
  rainbowMode: 2,
  speed: 80,
  text: "Hello, iPixel!",
});

await delay(5000); // Display for 5 seconds

await controller.clear();

await delay(5000); // Display for 5 seconds

await controller.powerOff();
await controller.disconnect();
