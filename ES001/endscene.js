const basePath = import.meta.url.substring(0, import.meta.url.lastIndexOf("/"));
export const CONFIG_PATH = `${basePath}/config.json`;

export default class EndScene extends Phaser.Scene {
  constructor() {
    super("EndScene");
  }

  preload() {
    this.load.json("config22", CONFIG_PATH);

    this.load.once("filecomplete-json-config22", () => {
      const config = this.cache.json.get("config22");
      const images = config.images;

      Object.entries(images).forEach(([key, path]) => {
        this.load.image(key, path);
      });

      this.load.start();
    });
  }

  create() {
    this.add.image(360, 640, "background");
    const playbtn = this.add.image(360, 751.5, "playbtn").setOrigin(0.5);

    playbtn.setInteractive({
      pixelPerfect: true,
      useHandCursor: true,
    });

    playbtn.on("pointerover", () => playbtn.setScale(1.05));
    playbtn.on("pointerout", () => playbtn.setScale(1));

    playbtn.on("pointerdown", () => {
      this.scene.stop(); // ⛔️ Stop this scene
      this.events.emit("sceneComplete", this.scene.key); // ✅ Tell gamerunner to go to next block
    });

    // Fullscreen and orientation lock
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock("portrait-primary").catch(() => {});
    }
    if (this.scale.fullscreen.available && !this.scale.isFullscreen) {
      this.scale.startFullscreen();
    }
  }
}
