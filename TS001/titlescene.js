const basePath = import.meta.url.substring(0, import.meta.url.lastIndexOf("/"));
export const CONFIG_PATH = `${basePath}/config.json`;

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super("TitleScene");
  }

  preload() {
    this.load.json("config32", CONFIG_PATH);

    this.load.once("filecomplete-json-config32", () => {
      const config = this.cache.json.get("config32");
      const images = config.images;

      Object.entries(images).forEach(([key, path]) => {
        this.load.image(key, path);
      });

      this.load.start();
    });
  }

  create() {
    // Orientation + fullscreen setup
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock("portrait-primary").catch(() => {});
    }
    if (this.scale.fullscreen.available && !this.scale.isFullscreen) {
      this.scale.startFullscreen();
    }

    this.add.image(360, 640, "background");
    const character1 = this.add.image(-100, 906.5, "character1").setOrigin(0.5);

    this.tweens.add({
      targets: character1,
      x: 354.5,
      ease: "Back",
      duration: 1000,
    });

    const playbtn = this.add.image(363, 483.5, "playbtn").setOrigin(0.5);

    playbtn.setInteractive({
      pixelPerfect: true,
      useHandCursor: true,
    });

    playbtn.on("pointerover", () => playbtn.setScale(1.05));
    playbtn.on("pointerout", () => playbtn.setScale(1));

    playbtn.once("pointerdown", () => {
      console.log("▶️ TitleScene Play Clicked");
      this.scene.stop();
      this.events.emit("sceneComplete", this.scene.key);
    });
  }
}
