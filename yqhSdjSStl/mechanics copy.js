
export const SCREEN_WIDTH = 1920;
export const SCREEN_HEIGHT = 1080;

export default class GamePlayScene extends Phaser.Scene {
  constructor() {
    super('GamePlayScene');
  }

  preload() {
    // determine base path for assets
    const basePath = import.meta.url.substring(
      0,
      import.meta.url.lastIndexOf('/')
    );

    // load our JSON config (which now includes a `fonts` array)
    this.load.json('levelConfig', `${basePath}/config.json`);

    this.load.once('filecomplete-json-levelConfig', () => {
      const cfg = this.cache.json.get('levelConfig');

      // ─── inject fonts from JSON ──────────────────────────
      for (const font of cfg.fonts || []) {
        if (font.google) {
          // Google Fonts URL
          const family  = font.name.replace(/ /g, '+');
          const weights = (font.weights || []).join(',');
          const href    = `https://fonts.googleapis.com/css2?family=${family}${weights?':wght@'+weights:''}&display=swap`;
          const link    = document.createElement('link');
          link.rel     = 'stylesheet';
          link.href    = href;
          document.head.appendChild(link);
        } else if (font.url) {
          // local TTF/OTF
          const weight   = font.weight || 'normal';
          const styleTag = document.createElement('style');
          styleTag.innerText = `
@font-face {
  font-family: '${font.name}';
  src: url('${font.url}') format('truetype');
  font-weight: ${weight};
  font-style: normal;
}
`;
          document.head.appendChild(styleTag);
        }
      }
      // ────────────────────────────────────────────────────

      // now load the hero spritesheet (as before)
      const sheets    = cfg.sheets || {};
      const heroData  = sheets.hero || {};
      const rawMain   = new URLSearchParams(window.location.search).get('main') || '';
      const cleanMain = rawMain.replace(/^"|"$/g, '');
      const sheetUrl  =
        cleanMain ||
        heroData.url ||
        `${basePath}/assets/hero.png`;

      const frameW = heroData.frameWidth  || 103;
      const frameH = heroData.frameHeight || 142;
      this.load.spritesheet('hero', sheetUrl, {
        frameWidth:  frameW,
        frameHeight: frameH,
      });

      // images
      if (cfg.images) {
        for (const [key, url] of Object.entries(cfg.images)) {
          this.load.image(key, url);
        }
      }

      // other spritesheets
      if (cfg.spritesheets) {
        for (const [key, sheet] of Object.entries(cfg.spritesheets)) {
          this.load.spritesheet(key, sheet.path, {
            frameWidth: sheet.frameWidth,
            frameHeight: sheet.frameHeight,
          });
        }
      }

      // audio
      if (cfg.audio) {
        for (const [key, url] of Object.entries(cfg.audio)) {
          this.load.audio(key, url);
        }
      }

      // start loading everything
      this.load.start();
    });
  }

  create() {
    const levelData = this.cache.json.get('levelConfig');
    this.levelData = levelData; // keep for endlevel

    // Prepare holders for specific dynamic texts
    this.htpText = null;
    this.htpMessageText = null;
    this.levelText = null;

    // Dynamic text from JSON
    const texts = levelData.texts || {};
    const textLayouts = {
      clueLabel: {
        x: 60, y: 60,
        origin: { x: 0, y: 0 },
        style: { font: 'bold 60px Outfit', fill: 'black', align: 'center' },
        depth: 5
      },
      clueValue: {
        x: 230, y: 70,
        origin: { x: 0, y: 0 },
        style: { font: '50px Outfit', fill: 'black', align: 'center' },
        depth: 5
      },
      htp: {
        x: 800, y: 420,
        origin: { x: 0, y: 0 },
        style: { font: '60px Outfit', fill: 'white', align: 'center' },
        depth: 15
      },
      htpMessage: {
        x: 940, y: 580,
        origin: { x: 0.5, y: 0.5 },
        style: { font: '40px Outfit', fill: 'white', align: 'center', wordWrap: { width: 560 } },
        depth: 15
      }
    };

    Object.entries(textLayouts).forEach(([key, cfg]) => {
      const content = texts[key];
      if (!content) return;
      const txt = this.add
        .text(cfg.x, cfg.y, content, cfg.style)
        .setOrigin(cfg.origin.x, cfg.origin.y)
        .setDepth(cfg.depth);
      if (key === 'htp') this.htpText = txt;
      if (key === 'htpMessage') this.htpMessageText = txt;
    });

    // Start screen UI
    const starbg = this.add.image(0, 0, 'startbg')
      .setOrigin(0, 0).setDepth(5).setScale(1.5);
    const playbg = this.add.image(SCREEN_WIDTH/2, SCREEN_HEIGHT/2, 'playbg')
      .setDepth(7).setScale(0.7);
    const playbtn = this.add.image(SCREEN_WIDTH/2, 775, 'playbtnbg')
      .setDepth(8).setScale(0.65).setInteractive();

    this.physics.pause();
    playbtn.on('pointerdown', () => {
      starbg.destroy();
      playbg.destroy();
      playbtn.destroy();
      if (this.htpText)       this.htpText.destroy();
      if (this.htpMessageText) this.htpMessageText.destroy();
      this.physics.resume();
      console.log('Game started');
    });


    // Input & scaling
    this.game.canvas.style.touchAction = 'none';
    this.speed = 300;
    this.scale.on('orientationchange', this.handleOrientationChange, this);
    this.handleOrientationChange(this.scale.orientation);

    // Background music
    this.bgMusic = this.sound.add('bgmusic', { loop: true, volume: 0.5 });
    this.bgMusic.play();

    // Hero walk animation
    this.anims.create({
      key: 'hero-walk',
      frames: this.anims.generateFrameNumbers('hero', { start: 1, end: 6 }),
      frameRate: 10,
      repeat: -1,
    });

    // Main UI background & clue icon
    this.add.image(400, 300, 'bg').setScale(0.49);
    this.add.image(380, 100, 'clue').setDepth(4);

    // Hint button
    const hintBtn = this.add
      .image(1820, 50, 'hint')
      .setInteractive()
      .setDepth(20)
      .setScrollFactor(0)
      .setScale(0.6);

    hintBtn.on('pointerdown', () => {
      if (this.hintContainer) return;

      this.physics.pause();
      const container = this.add.container(400, 300).setDepth(50);
      this.hintContainer = container;

      const panel = this.add.image(600, -100, 'board').setOrigin(0.5).setScale(0.5);
      const closeBtn = this.add
        .image(590, -200, 'close')
        .setScale(0.5)
        .setInteractive({ useHandCursor: true });

      // Dynamic hint text
      const hintStr = texts.hintMessage || '';
      const hintCfg = {
        x: 620,
        y: -80,
        origin: { x: 0.5, y: 0.5 },
        style: { font: '30px monospace', fill: '#fff', align: 'center', wordWrap: { width: 560 } },
        depth: 50
      };
      const hintText = this.add
        .text(hintCfg.x, hintCfg.y, hintStr, hintCfg.style)
        .setOrigin(hintCfg.origin.x, hintCfg.origin.y);

      closeBtn.on('pointerdown', () => {
        this.physics.resume();
        container.destroy();
        this.hintContainer = null;
      });

      container.add([panel, hintText, closeBtn]);
    });

    // Fullscreen toggle
    this.input.addPointer(2);
    this.input.on('pointerup', () => {
      if (this.scale.fullscreen.available) {
        this.scale.startFullscreen();
      }
    });

    // Touch controls
    this.moveLeft = this.moveRight = false;
    this.btnLeft = this.add
      .image(80, 1000, 'left')
      .setInteractive()
      .setDepth(20)
      .setScrollFactor(0)
      .setScale(0.7);
    this.btnRight = this.add
      .image(310, 1000, 'right')
      .setInteractive()
      .setDepth(20)
      .setScrollFactor(0)
      .setScale(0.7);
    this.btnJump = this.add
      .image(1820, 1000, 'jump')
      .setInteractive()
      .setDepth(20)
      .setScrollFactor(0)
      .setScale(0.7);

    // Button handlers
    this.btnLeft
      .on('pointerdown', () => {
        this.moveLeft = true;
        this.hero.setVelocityX(-this.speed).setFlipX(true);
      })
      .on('pointerup', () => {
        this.moveLeft = false;
        this.hero.setVelocityX(0);
      })
      .on('pointerout', () => {
        this.moveLeft = false;
        this.hero.setVelocityX(0);
      });

    this.btnRight
      .on('pointerdown', () => {
        this.moveRight = true;
        this.hero.setVelocityX(this.speed).setFlipX(false);
      })
      .on('pointerup', () => {
        this.moveRight = false;
        this.hero.setVelocityX(0);
      })
      .on('pointerout', () => {
        this.moveRight = false;
        this.hero.setVelocityX(0);
      });

    this.btnJump.on('pointerdown', () => {
      if (this.hero.body.onFloor()) {
        this.hero.setVelocityY(-700);
      }
    });

    // Physics groups
    this.platforms = this.physics.add.staticGroup();
    this.spikes = this.physics.add.staticGroup();
    this.buttons = this.physics.add.staticGroup();
    this.next = this.physics.add.staticGroup();

    // Static stick
    this.stick = this.physics.add
      .staticImage(1680, 450, 'stick')
      .setDepth(5)
      .setScale(0.34)
      .refreshBody();

    // Next (door)
    this.next
      .create(1945, 550, 'next')
      .setDepth(0)
      .setScale(0.5)
      .refreshBody();

    // Spawn modules from config
    levelData.modules.forEach((m) => {
      let sprite;
      if (m.type === 'platform') {
        sprite = this.platforms.create(m.x, m.y, 'platform').setDepth(1);
      } else if (m.type === 'spike') {
        sprite = this.spikes.create(m.x, m.y, 'spike').setDepth(0.5);
      } else if (m.type === 'button') {
        sprite = this.buttons
          .create(m.x, m.y, 'button')
          .setData('pressed', false)
          .setDepth(5);
      }
      if (!sprite) return;
      if (m.width && m.height) sprite.setDisplaySize(m.width, m.height);
      else if (m.scale) sprite.setScale(m.scale);
      if (m.angle) sprite.setAngle(m.angle);
      sprite.refreshBody();
    });

    // Hero setup
    this.hero = this.physics.add
      .sprite(levelData.spawn.x, levelData.spawn.y, 'hero')
      .setDepth(10)
      .setScale(0.9)
      .setCollideWorldBounds(true);

    // Colliders & overlaps
    this.physics.add.collider(this.hero, this.platforms);
    this.physics.add.collider(this.hero, this.stick);

    this.physics.add.overlap(this.hero, this.next, () => {
      console.log('Level completed!');
      this.bgMusic.stop();
      this.physics.pause();
      this.endlevel();
    });

    this.physics.add.collider(
      this.hero,
      this.spikes,
      (hero, spike) => {
        this.deadMusic = this.sound.add('death', {
          loop: false,
          volume: 0.5,
        });
        this.deadMusic.play();

        if (this.hero1) {
          this.hero1.destroy();
          this.hero1 = null;
        }

        const { x, y } = hero;
        this.hero1 = this.physics.add
          .sprite(x, y, 'hero')
          .setFrame(4)
          .setAngle(-80)
          .setDepth(10)
          .setScale(1)
          .setCollideWorldBounds(true);

        this.hero1.body.setGravityY(500);
        this.physics.add.collider(this.hero1, this.platforms);
        this.physics.add.collider(this.hero1, this.buttons);

        hero.setPosition(levelData.spawn.x, levelData.spawn.y);
        hero.setVelocity(0, 0);
      }
    );

    this.physics.add.overlap(
      this.hero,
      this.buttons,
      (hero, btn) => {
        if (!btn.getData('pressed')) {
          btn.setData('pressed', true);
          ['button1'].forEach((tex, i) => {
            this.time.delayedCall(100 * i, () => {
              btn.setTexture(tex);
              if (i === 0 && this.stick) {
                this.stick.destroy();
                this.stick = null;
              }
              if (i === 0) {
                btn.setScale(0.06);
                btn.setData('pressed', false);
              }
            });
          });
        }
      }
    );

    this.cursors = this.input.keyboard.createCursorKeys();
  }

  update() {
    let moving = false;

    if (this.cursors.left.isDown || this.moveLeft) {
      this.hero.setVelocityX(-this.speed).setFlipX(true);
      moving = true;
    } else if (this.cursors.right.isDown || this.moveRight) {
      this.hero.setVelocityX(this.speed).setFlipX(false);
      moving = true;
    } else {
      this.hero.setVelocityX(0);
    }

    if (moving) {
      this.hero.anims.play('hero-walk', true);
    } else {
      this.hero.anims.stop();
      this.hero.setFrame(1);
    }

    if (this.cursors.up.isDown && this.hero.body.onFloor()) {
      this.hero.setVelocityY(-700);
    }
  }

  handleOrientationChange(orientation) {
    // Remove old prompt
    if (this.rotatePrompt) {
      this.rotatePrompt.destroy();
      this.rotatePrompt = null;
      this.physics.resume();
      this.sound.resumeAll();
    }

    // 0 = portrait
    if (orientation === Phaser.Scale.PORTRAIT) {
      const W = this.cameras.main.width;
      const H = this.cameras.main.height;

      this.rotatePrompt = this.add
        .container(0, 0)
        .setDepth(100)
        .setScrollFactor(0);

      // full-screen overlay
      const bg = this.add
        .rectangle(W / 2, H / 2, W, H, 0x000000, 0.7)
        .setInteractive(
          new Phaser.Geom.Rectangle(-W / 2, -H / 2, W, H),
          Phaser.Geom.Rectangle.Contains
        );

      const msg = this.add
        .text(
          W / 2,
          H / 2,
          ' Please rotate your device\n     to landscape',
          {
            font: '48px monospace',
            fill: '#fff',
            align: 'center',
            wordWrap: { width: W * 0.8 },
          }
        )
        .setOrigin(0.5);

      this.rotatePrompt.add([bg, msg]);
      this.physics.pause();
      this.sound.pauseAll();
    }
  }
  endlevel() {
    this.btnLeft.disableInteractive();
    this.btnRight.disableInteractive();
    this.btnJump.disableInteractive();

    const playbg1 = this.add.image(910, SCREEN_HEIGHT / 2, 'playbg1').setDepth(10).setScale(0.6);
    // add level text from JSON
    const levelTxtStr = this.levelData.texts.leveltxt || '';
    this.levelText = this.add.text(SCREEN_WIDTH / 2 - 20, 540, levelTxtStr, { font: '50px Outfit', fill: 'white', align: 'center', wordWrap: { width: 800 } })
      .setOrigin(0.5)
      .setDepth(11);

    const startbg1 = this.add.image(0, 0, 'startbg').setOrigin(0, 0).setDepth(8).setScale(1.5);
    const restart = this.add.image(760, 650, 'restart').setDepth(10).setScale(0.5).setInteractive();
    restart.on('pointerdown', () => {
      playbg1.destroy();
      if (this.levelText) { this.levelText.destroy(); this.levelText = null; }
      this.scene.restart();
    });

    const nextbtn = this.add.image(1050, 650, 'nextbtn').setDepth(10).setScale(0.5).setInteractive();
    nextbtn.on('pointerdown', () => {
      playbg1.destroy();
      if (this.levelText) { this.levelText.destroy(); this.levelText = null; }
      this.scene.stop();
      this.game.events.emit('sceneComplete', this.scene.key);
    });
  }
}