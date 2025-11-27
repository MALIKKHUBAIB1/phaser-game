import { Scenes } from "./importer.js";

let game;
let currentSceneIndex = 0;

function applyOrientation(orientation) {
  const container = document.getElementById("game-container");
  const gameDiv = document.getElementById("game");

  // Tell parent iframe about orientation
  const payload = JSON.stringify({ type: "orientation", value: orientation });

  if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
    window.ReactNativeWebView.postMessage(payload);
  } else if (window.parent) {
    window.parent.postMessage(payload, "*");
  }


  // Reset styles
  container.style.transform = "";
  container.style.width = "100vw";
  container.style.height = "100vh";
  gameDiv.style.transform = "";
  gameDiv.style.transformOrigin = "center center";

  if (orientation === "landscape") {
    // Rotate the container for landscape blocks
    container.style.width = "100vh";
    container.style.height = "100vw";
    container.style.transform = "rotate(90deg) translateY(-100%)";
    container.style.transformOrigin = "top left";
    container.style.position = "absolute";
    gameDiv.style.width = "100%";
    gameDiv.style.height = "100%";
  }
}


window.addEventListener("message", (event) => {
  let data = event.data;

  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch (_) {
      return;
    }
  }

  if (data?.type === "appState") {
    if (data.value === "background") {
      console.log("🔇 Muting all sounds (App in background)");
      if (game?.sound) game.sound.mute = true;
    } else if (data.value === "active") {
      console.log("🔊 Unmuting all sounds (App in foreground)");
      if (game?.sound) game.sound.mute = false;
    }
  }

});



function launchScene(index, data = {}) {
  const { scene: SceneClass, config: sceneConfig } = Scenes[index];

  setTimeout(() => {
    applyOrientation(sceneConfig.orientation);
  }, 100);

  const config = {
    type: Phaser.CANVAS,
    width: sceneConfig.width,
    height: sceneConfig.height,
    parent: "game",
    dom: { createContainer: true },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      parent: "game-container",
    },
    physics: {
      default: "arcade",
      arcade: {
        gravity: { y: 1000 },
        debug: true,
        fixedStep: true,
        fps: 60,
      },
    },
    scene: {
      preload: function () {
        console.log("▶️ Starting preload for scene:", SceneClass.name);
        this._actualScene = new SceneClass(sceneConfig);

        Object.assign(this._actualScene, {
          sys: this.sys,
          cache: this.cache,
          scene: this.scene,
          add: this.add,
          input: this.input,
          load: this.load,
          anims: this.anims,
          sound: this.sound,
          physics: this.physics,
          time: this.time,
          game: this.game,
          events: this.events,
        });

        if (this._actualScene.preload) {
          this._actualScene.preload.call(this);
        }

        this.load.once("complete", () => {
          console.log("✅ Assets loaded for:", SceneClass.name);
          if (this._actualScene.create) {
            this._actualScene.create.call(this);
            console.log("🎮 Scene create called for:", SceneClass.name);
          }

          this.events.once("sceneComplete", () => {
            console.log("➡️ Scene complete:", SceneClass.name);
            currentSceneIndex++;
            if (game && game.scale.isFullscreen) {
              game.scale.stopFullscreen();
            }
            if (currentSceneIndex >= Scenes.length) {
              currentSceneIndex = 0; // 🔁 Loop back to the beginning
            }

            setTimeout(() => {
              game.destroy(true); // 🔁 Now destroy safely
              launchScene(currentSceneIndex);
            }, 100);
          });
        });

        this.load.start();
      },
      update: function (time, delta) {
        if (this._actualScene && this._actualScene.update) {
          this._actualScene.update.call(this, time, delta);
        }
      },
    },
  };

  game = new Phaser.Game(config);
  if (game.scale.fullscreen.available && !game.scale.isFullscreen) {
    game.scale.startFullscreen();
  }
}

launchScene(currentSceneIndex);
