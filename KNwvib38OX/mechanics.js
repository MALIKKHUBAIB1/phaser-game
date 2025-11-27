const basePath = import.meta.url.substring(0, import.meta.url.lastIndexOf('/'));
export const CONFIG_PATH = `${basePath}/config.json`;
const width = 1080;
const height = 1920;

export default class GamePlayScene extends Phaser.Scene {
  constructor() {
    super('GamePlayScene');
    this.bird = null;
    this.pipes = null;
    this.score = 0;
    this.highScore = localStorage.getItem('flappyHighScore') || 0;
    this.scoreText = null;
    this.highScoreText = null;
    this.gameOver = false;
    this.ground = null;
    this.background = null;
    this.isGameStarted = false;
    this.sounds = {}; // Initialize sounds as an empty object
    this.startMessage = null;
    this.level = null;
    this.target = null;
    this.startgamenow = 0;
    this.config = null;
    this.targetscore = 0;
    this.pipeSpeed = 300;
    this.gap = 300;
    this.levelClearedTriggered = false;
  }

  preload() {
    this.load.json('config12', CONFIG_PATH);
  }

  create() {
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock("portrait-primary").catch(() => { });
    }
    if (this.scale.fullscreen.available && !this.scale.isFullscreen) {
      this.scale.startFullscreen();
    }

    this.config = this.cache.json.get('config12');
    this.textContent = this.config.text || {};

    // Load images
    Object.entries(this.config.images || {}).forEach(([key, path]) => {
      this.load.image(key, path);
    });

    // Load audio
    Object.entries(this.config.audio || {}).forEach(([key, path]) => {
      this.load.audio(key, path);
    });

    // Load hero spritesheet
    const sheets = this.config.spritesheets || {};
    const heroData = sheets.hero || {};
    const rawMain = new URLSearchParams(window.location.search).get('main') || '';
    const cleanMain = rawMain.replace(/^"|"$/g, '');
    const sheetUrl = cleanMain || heroData.path || `${basePath}/assets/characters.png`;
    const frameW = heroData.frameWidth || 103;
    const frameH = heroData.frameHeight || 142;

    this.load.spritesheet('doodler', sheetUrl, {
      frameWidth: frameW,
      frameHeight: frameH,
    });

    // When all assets are loaded
    this.load.once('complete', () => {
      // Safeguard: Ensure this.sounds is an object
      if (!this.sounds || typeof this.sounds !== 'object') {
        console.warn('this.sounds was undefined or not an object, reinitializing');
        this.sounds = {};
      }

      // Populate sounds object with loaded audio
      Object.keys(this.config.audio || {}).forEach(key => {
        try {
          this.sounds[key] = this.sound.add(key);
        } catch (error) {
          console.warn(`Failed to load audio for key "${key}":`, error);
        }
      });

      this.pipes = this.physics.add.group();

      const level1 = this.config.level1 || {};
      this.targetscore = level1.targetscore || 3;
      this.pipeSpeed = level1.pipeSpeed || 300;
      this.gap = level1.gap || 300;

      this.background = this.add
        .tileSprite(540, 900, width, height, 'flappybackground')
        .setDisplaySize(width, height)
        .setDepth(0);

      this.ground = this.add
        .tileSprite(540, 1800, width, 200, 'ground')
        .setDisplaySize(width, 400)
        .setDepth(2);
      this.physics.add.existing(this.ground, true);

      createBird(this);
      createColliders(this);
      createScore(this, this.config);
      taskpanel(this, this.config);
    }, this); // Ensure 'this' context is bound to the callback

    this.load.start();

    this.input.addPointer(2);
    this.input.on('pointerup', () => {
      if (this.scale.fullscreen.available && !this.scale.isFullscreen) {
        this.scale.startFullscreen();
      }
    });
  }

  update() {
    if (this.gameOver) return;

    if (this.isGameStarted) {
      this.background.tilePositionX += 3;
      this.ground.tilePositionX += 3;
    } else if (this.bird) {
      this.bird.y = 640 + Math.sin(this.time.now * 0.003) * 40;
    }

    if (this.bird && (this.bird.y < 0 || this.bird.y > height - 200)) {
      gameOverHandler(this, this.config);
    }
  }
}

function resetGame(scene, config) {
  scene.score = 0;
  scene.gameOver = false;
  scene.isGameStarted = false;
  scene.startgamenow = 0;
  scene.levelClearedTriggered = false;

  if (scene.anims.exists('flap')) {
    scene.anims.remove('flap');
  }

  if (scene.bird) {
    scene.bird.destroy();
    scene.bird = null;
  }

  if (scene.pipes) {
    scene.pipes.getChildren().forEach(pipe => pipe.destroy());
    scene.pipes.clear(true, true);
  }

  if (scene.startMessage) { scene.startMessage.destroy(); scene.startMessage = null; }
  if (scene.scoreText) { scene.scoreText.destroy(); scene.scoreText = null; }
  if (scene.highScoreText) { scene.highScoreText.destroy(); scene.highScoreText = null; }
  if (scene.level) { scene.level.destroy(); scene.level = null; }
  if (scene.target) { scene.target.destroy(); scene.target = null; }

  if (scene.physics.world && scene.physics.world.colliders) {
    scene.physics.world.colliders.destroy();
  }
}

function createBird(scene) {
  if (!scene.textures.exists('doodler')) {
    console.warn('Doodler texture not loaded yet');
    return;
  }

  scene.bird = scene.physics.add.sprite(200, 640, 'doodler', 5)
    .setCollideWorldBounds(true)
    .setScale(0.8)
    .setBounce(0)
    .setDragY(50)
    .setDepth(3);

  scene.bird.body.allowGravity = false;
  scene.bird.body.setSize(103, 143).setOffset(0, 0);

  if (!scene.anims.exists('flap')) {
    scene.anims.create({
      key: 'flap',
      frames: [
        { key: 'doodler', frame: 3 },
        { key: 'doodler', frame: 5 },
        { key: 'doodler', frame: 4 }
      ],
      frameRate: 10,
      repeat: -1
    });
  }
  scene.bird.anims.play('flap');

  scene.startMessage = scene.add.image(540, 960, 'message')
    .setScale(2.5)
    .setDepth(4);
}

function createColliders(scene) {
  scene.physics.add.collider(scene.bird, scene.pipes, () => gameOverHandler(scene, scene.config), null, scene);
  scene.physics.add.collider(scene.bird, scene.ground, () => gameOverHandler(scene, scene.config), null, scene);
}

function createScore(scene, config) {
  if (typeof scene.score !== 'number') {
    scene.score = 0;
  }

  scene.scoreText = scene.add.text(540, 100, scene.score.toString(), {
    fontFamily: 'outfit',
    fontSize: '128px',
    fill: '#fff',
    fontStyle: 'bold'
  })
    .setOrigin(0.5)
    .setDepth(4);

  // scene.highScoreText = scene.add.text(540, 200, `High: ${scene.highScore}`, {
  //   fontFamily: 'outfit',
  //   fontSize: '64px',
  //   fill: '#fff',
  //   fontStyle: 'bold'
  // })
  //   .setOrigin(0.5)
  //   .setDepth(4);
}

function handleClick(scene) {
  if (scene.startgamenow === 1) {
    if (!scene.isGameStarted) {
      console.log("Starting game");
      startGame(scene, scene.config);
    } else if (!scene.gameOver) {
      flapBird(scene, scene.config);
    }
  }
}

function startGame(scene, config) {
  scene.isGameStarted = true;
  if (scene.startMessage) {
    scene.startMessage.destroy();
    scene.startMessage = null;
  }
  scene.bird.body.allowGravity = true;
  scene.bird.setGravityY(800);
  flapBird(scene, scene.config);
  createPipe(scene, scene.config);
}

function flapBird(scene, config) {
  if (!scene.bird || scene.gameOver) return;
  scene.bird.setVelocityY(-400);
  if (scene.sounds.flap) scene.sounds.flap.play();
}

function createPipe(scene, config) {
  if (scene.gameOver) return;

  const pipeWidth = 104;
  const pipeHeight = 960;
  const x = width;
  const y = Phaser.Math.Between(scene.gap + 200, height - scene.gap - 600);

  const topPipe = scene.pipes.create(x, y - scene.gap / 2 - pipeHeight / 2, 'pipe')
    .setImmovable(true)
    .setVelocityX(-scene.pipeSpeed)
    .setScale(2, pipeHeight / 320)
    .setFlipY(true)
    .setDepth(1);
  topPipe.body.setAllowGravity(false);

  const bottomPipe = scene.pipes.create(x, y + scene.gap / 2 + pipeHeight / 2, 'pipe')
    .setImmovable(true)
    .setVelocityX(-scene.pipeSpeed)
    .setScale(2, pipeHeight / 320)
    .setDepth(1);
  bottomPipe.body.setAllowGravity(false);

  const scoreZone = scene.add.zone(x + pipeWidth / 2, y, 10, scene.gap);
  scene.physics.world.enable(scoreZone);
  scoreZone.body
    .setImmovable(true)
    .setVelocityX(-scene.pipeSpeed)
    .setAllowGravity(false);
  scoreZone.scored = false;

  scene.physics.add.overlap(scene.bird, scoreZone, (_, zone) => {
    if (!zone.scored) {
      zone.scored = true;
      updateScore(scene, scene.config);
    }
  }, null, scene);

  scene.time.delayedCall(1500, () => createPipe(scene, scene.config));
}

function updateScore(scene, config) {
  scene.score++;
  scene.scoreText.setText(scene.score.toString());
  if (scene.sounds.score) scene.sounds.score.play();

  if (scene.score > scene.highScore) {
    scene.highScore = scene.score;
    scene.highScoreText.setText(`High: ${scene.highScore}`);
    localStorage.setItem('flappyHighScore', scene.highScore);
  }

  if (scene.score >= scene.targetscore && !scene.levelClearedTriggered) {
    scene.levelClearedTriggered = true;
    scene.time.delayedCall(500, () => {
      scene.physics.pause();
      levelcleared(scene, scene.config);
    });
  }
}

function gameOverHandler(scene, config) {
  if (scene.gameOver) return;

  scene.gameOver = true;
  scene.isGameStarted = false;
  scene.physics.pause();
  if (scene.bird) scene.bird.anims.stop();

  if (scene.startMessage) {
    scene.startMessage.destroy();
    scene.startMessage = null;
  }

  const backdrop = scene.add.image(0, 0, 'backdrop').setOrigin(0).setDepth(4).setInteractive();
  const gameOverImage = scene.add.image(540, 800, 'gameover').setDepth(4);

  scene.add.text(530, 800,
    `${scene.textContent.targetScore || 'Target: '}                                       ${scene.targetscore}`,
    { fontFamily: 'outfit', fontSize: '60px', fontWeight: '400', color: '#fff' }
  ).setOrigin(0.5).setDepth(4);

  scene.add.text(530, 960,
    `${scene.textContent.yourScore || 'Your Score: '}                                 ${scene.score}`,
    { fontFamily: 'outfit', fontSize: '60px', fontWeight: '400', color: '#fff' }
  ).setOrigin(0.5).setDepth(4);

  scene.gameovertxt1 = scene.add.text(450, 650,
    scene.textContent.gameOver || 'Game Over',
    { fontFamily: 'outfit', fontSize: 'bold 70px', fontWeight: '500', color: '#fff' }
  )
    .setOrigin(0.5)
    .setDepth(4)
    .setScrollFactor(0);

  const restartButton = scene.add.image(540, 1200, 'restart')
    .setScale(1)
    .setDepth(4)
    .setInteractive();

  restartButton.on('pointerover', () => restartButton.setScale(1.1));
  restartButton.on('pointerout', () => restartButton.setScale(1));
  restartButton.on('pointerdown', () => {
    resetGame(scene, scene.config);
    scene.scene.restart();
  });
}

function levelcleared(scene, config) {
  const cam = scene.cameras.main;

  scene.add.image(0, 0, 'backdrop')
    .setOrigin(0)
    .setDepth(4)
    .setInteractive();

  scene.add.image(cam.centerX, cam.centerY - 30, 'lvlboard')
    .setDepth(5);

  scene.add.text(cam.centerX - 85, cam.centerY - 210,
    scene.textContent.levelCleared || 'Level Cleared',
    { fontFamily: 'outfit', fontSize: '70px', fontWeight: '500', color: '#fff' }
  ).setOrigin(0.5).setDepth(5);

  scene.add.text(cam.centerX + 10, cam.centerY - 40,
    `${scene.textContent.targetScore || 'Target: '}                                        ${scene.targetscore}`,
    { fontFamily: 'outfit', fontSize: '60px', fontWeight: '900', color: '#fff' }
  ).setOrigin(0.5).setDepth(5);

  scene.add.text(cam.centerX + 10, cam.centerY + 100,
    `${scene.textContent.yourScore || 'Your Score: '}                             ${scene.score}`,
    { fontFamily: 'outfit', fontSize: '60px', fontWeight: '900', color: '#fff' }
  ).setOrigin(0.5).setDepth(5);

  const nextButton = scene.add.image(cam.centerX, cam.centerY + 400, 'nxtlvl')
    .setOrigin(0.5)
    .setScale(1)
    .setInteractive({ pixelPerfect: true, useHandCursor: true })
    .setDepth(5);

  nextButton.on('pointerover', () => nextButton.setScale(1.1));
  nextButton.on('pointerout', () => nextButton.setScale(1));
  nextButton.on('pointerdown', () => {
    scene.physics.pause();
    scene.scene.stop();
    resetGame(scene, scene.config);
    scene.events.emit('sceneComplete', scene.scene.key);
  });
}

function taskpanel(scene, config) {
  const backdrop = scene.add.image(0, 0, 'backdrop').setOrigin(0).setInteractive().setDepth(3);
  const panel = scene.add.image(540, 800, 'taskpanel').setDepth(5);


  const target = scene.add.text(540, 1030,
    `${config.text?.targetLabel || 'Target: '}                                         ${scene.targetscore}`,
    { fontFamily: 'outfit', fontSize: '60px', fontWeight: '900', color: '#fff' }
  ).setOrigin(0.5).setDepth(8);

  const htptext = scene.add.text(515, 800,
    config.text?.tapInstructions || 'Tap repeatedly to fly and \ndodge oncoming obstacles',
    { fontFamily: 'outfit', fontSize: '60px', fontWeight: '400', fill: 'white', lineSpacing: 13 }
  ).setOrigin(0.5).setDepth(8);

  const htptext1 = scene.add.text(440, 580,
    config.text?.howToPlay || 'How to Play',
    { fontFamily: 'outfit', fontSize: 'bold 70px', fontWeight: '400', fill: '#fff' }
  ).setOrigin(0.5).setDepth(5);

  const playbtn = scene.add.image(540, 1260, 'playbtn1')
    .setOrigin(0.5)
    .setScale(1)
    .setInteractive({ pixelPerfect: true, useHandCursor: true });

  backdrop.setDepth(3);
  panel.setDepth(5);
  playbtn.setDepth(5);

  // const taskpanelcontainer = this.add.container(0, 0, [backdrop, taskpanel, htptext, scene.level, scene.target, playbtn]).setDepth(4);

  playbtn.on('pointerover', () => playbtn.setScale(1.1));
  playbtn.on('pointerout', () => playbtn.setScale(1));
  playbtn.on('pointerdown', () => {
    backdrop.destroy();
    panel.destroy();
    playbtn.destroy();
    htptext.destroy();
    htptext1.destroy();
    target.destroy();


    scene.startgamenow = 1;
    scene.input.on('pointerdown', () => handleClick(scene), scene);
  });
}
