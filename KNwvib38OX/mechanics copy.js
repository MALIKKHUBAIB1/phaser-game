const basePath = import.meta.url.substring(0, import.meta.url.lastIndexOf('/'));
export const CONFIG_PATH = `${basePath}/config.json`;
const pipesToRender = 4;
const width = 720;
const height = 1280;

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
        this.sounds = {};
        this.startMessage = null;
        this.level = null;
        this.target = null;
        this.startgamenow = 0;
    }

    preload() {
        this.load.json('config12', CONFIG_PATH);

    }
    create() {
        const config = this.cache.json.get('config12');

        // Load images
        const images = config.images || {};
        Object.entries(images).forEach(([key, path]) => {
            this.load.image(key, path);
        });

        // Load audio
        const audioFiles = config.audio || {};
        Object.entries(audioFiles).forEach(([key, path]) => {
            this.load.audio(key, path);
        });

        // Load spritesheets
        const sheets = config.spritesheets || {};
        Object.entries(sheets).forEach(([key, data]) => {
            this.load.spritesheet(key, data.path, {
                frameWidth: data.frameWidth,
                frameHeight: data.frameHeight
            });
        });

        // When all assets are loaded
        this.load.once('complete', () => {
            this.initGame(config);
        });

        this.load.start();
    }

    initGame(config) {
        this.pipes = this.physics.add.group();

        this.sounds.flap = this.sound.add('flap');
        this.sounds.score = this.sound.add('score');
        this.sounds.hit = this.sound.add('hit');
        this.sounds.die = this.sound.add('die');

        const level1 = config.level1 || {};
        this.targetscore = level1.targetscore || 3;
        this.pipeSpeed = level1.pipeSpeed || 300;
        const gravity = level1.gravity || 800;
        const flapVelocity = level1.flapVelocity || -400;
        this.gap = level1.gap || 300;

        this.levelClearedTriggered = false;

        this.background = this.add.tileSprite(360, 640, this.sys.game.config.width, this.sys.game.config.height, 'flappybackground')
            .setDisplaySize(this.sys.game.config.width, this.sys.game.config.height)
            .setDepth(0);

        this.ground = this.add.tileSprite(360, 1180, width, 200, 'ground')
            .setDisplaySize(width, 200)
            .setDepth(2);
        this.physics.add.existing(this.ground, true);

        this.createBird();
        this.createColliders();
        this.createScore();
        this.taskpanel();
    }



    resetGame() {
        this.score = 0;
        this.gameOver = false;
        this.isGameStarted = false;
        this.startgamenow = 0;

        if (this.anims.exists('flap')) {
            this.anims.remove('flap');
        }

        if (this.bird) {
            this.bird.destroy();
            this.bird = null;
        }

        if (this.pipes) {
            this.pipes.getChildren().forEach(pipe => {
                pipe.destroy();
            });
            this.pipes.clear(true, true);
        }

        if (this.startMessage) {
            this.startMessage.destroy();
            this.startMessage = null;
        }
        if (this.scoreText) {
            this.scoreText.destroy();
            this.scoreText = null;
        }
        if (this.highScoreText) {
            this.highScoreText.destroy();
            this.highScoreText = null;
        }
        if (this.level) {
            this.level.destroy();
            this.level = null;
        }
        if (this.target) {
            this.target.destroy();
            this.target = null;
        }

        if (this.physics.world && this.physics.world.colliders) {
            this.physics.world.colliders.destroy();
        }
    }

    createBird() {
        if (!this.textures.exists('doodler')) {
            console.warn('Doodler texture not loaded yet');
            return;
        }

        this.bird = this.physics.add.sprite(200, 640, 'doodler', 5)
            .setCollideWorldBounds(true)
            .setScale(0.8)
            .setBounce(0)
            .setDragY(50)
            .setDepth(3);

        this.bird.body.allowGravity = false;
        this.bird.body.setSize(103, 143).setOffset(0, 0);

        if (!this.anims.exists('flap')) {
            this.anims.create({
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

        this.bird.anims.play('flap');

        this.startMessage = this.add.image(500, 600, 'message')
            .setScale(1.6)
            .setDepth(4);
    }


    createColliders() {
        this.physics.add.collider(this.bird, this.pipes, this.gameOverHandler, null, this);
        this.physics.add.collider(this.bird, this.ground, this.gameOverHandler, null, this);
    }

    createScore() {
        this.scoreText = this.add.text(360, 100, this.score.toString(), {
            fontSize: '128px',
            fill: '#fff',
            fontStyle: 'bold'
        }).setOrigin(0.5).setDepth(4);
    }

    handleClick() {
        if (this.startgamenow === 1) {
            if (!this.isGameStarted) {
                this.startGame();
            } else if (!this.gameOver) {
                this.flapBird();
            }
        }
    }

    startGame() {
        this.isGameStarted = true;
        if (this.startMessage) {
            this.startMessage.destroy();
            this.startMessage = null;
        }
        this.bird.body.allowGravity = true;
        this.bird.setGravityY(800);
        this.flapBird();
        this.createPipe();
    }

    flapBird() {
        this.bird.setVelocityY(-400);
        this.sounds.flap.play();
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
            this.gameOverHandler();
        }
    }

    createPipe() {
        if (this.gameOver) return;

        const gap = 300;
        const pipeWidth = 104;
        const pipeHeight = 640;
        const x = width;
        const y = Phaser.Math.Between(gap + 200, height - gap - 200);

        const topPipe = this.pipes.create(x, y - gap / 2 - pipeHeight / 2, 'pipe')
            .setImmovable(true)
            .setVelocityX(-this.pipeSpeed)
            .setScale(2, pipeHeight / 320)
            .setFlipY(true)
            .setDepth(1);
        topPipe.body.setAllowGravity(false);

        const bottomPipe = this.pipes.create(x, y + gap / 2 + pipeHeight / 2, 'pipe')
            .setImmovable(true)
            .setVelocityX(-this.pipeSpeed)
            .setScale(2, pipeHeight / 320)
            .setDepth(1);
        bottomPipe.body.setAllowGravity(false);

        const scoreZone = this.add.zone(x + pipeWidth / 2, y, 10, gap);
        this.physics.world.enable(scoreZone);
        scoreZone.body.setImmovable(true)
            .setVelocityX(-this.pipeSpeed)
            .setAllowGravity(false);
        scoreZone.scored = false;
        this.physics.add.overlap(this.bird, scoreZone, (bird, zone) => {
            if (!zone.scored) {
                zone.scored = true;
                this.updateScore();
            }
        }, null, this);

        this.time.delayedCall(1500, this.createPipe, [], this);
    }

    updateScore() {
        this.score++;
        this.scoreText.setText(this.score.toString());
        this.sounds.score.play();

        if (this.score >= this.targetscore && !this.levelClearedTriggered) {
            this.levelClearedTriggered = true;
            this.time.delayedCall(500, () => {
                this.physics.pause();
                this.levelcleared();
            });
        }

        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('flappyHighScore', this.highScore);
        }
    }

    gameOverHandler() {
        if (this.gameOver) return;

        this.gameOver = true;
        this.isGameStarted = false;
        this.physics.pause();

        if (this.startMessage) {
            this.startMessage.destroy();
            this.startMessage = null;
        }

        this.sounds.hit.play();
        this.sounds.die.play();

        this.bird.anims.stop();
        const backdrop = this.add.image(0, 0, 'backdrop').setOrigin(0).setDepth(4).setInteractive();
        const gameOverImage = this.add.image(105, 344, 'gameover').setOrigin(0).setScale(0.5).setDepth(4);
        const finalScore = this.add.text(320, 480, `Target:             ${this.targetscore}`, {
            fontFamily: 'Nunito',
            fontSize: '48px',
            fontWeight: '900',
            fill: 'white'
        }).setOrigin(0.5).setDepth(4);
        const bestScore = this.add.text(330, 570, `Your Score:             ${this.score}`, {
            fontFamily: 'Nunito',
            fontSize: '48px',
            fontWeight: '900',
            fill: 'white'
        }).setOrigin(0.5).setDepth(4);

        this.gameovertxt1 = this.add.text(310, 400, `Game Over`, {
            fontFamily: 'Nunito',
            fontSize: '48px',
            fontWeight: '900',
            fill: 'white'
        }).setOrigin(0.5).setDepth(4).setScrollFactor(0);

        const restartButton = this.add.image(350, 680, 'restart').setScale(0.51).setDepth(4).setInteractive();
        restartButton.on('pointerover', () => restartButton.setScale(0.6));
        restartButton.on('pointerout', () => restartButton.setScale(0.5));
        restartButton.on('pointerdown', () => {
            this.resetGame();
            this.scene.restart();
        });
    }

    levelcleared() {
        const cam = this.cameras.main;

        this.add.image(0, 0, 'backdrop')
            .setOrigin(0)
            .setScrollFactor(0)
            .setDepth(4)
            .setInteractive();

        this.add.image(cam.centerX, cam.centerY - 30, 'lvlboard')
            .setScrollFactor(0)
            .setDepth(5)
            .setScale(0.5);

        this.add.text(cam.centerX - 20, cam.centerY - 120, 'Level Cleared', {
            fontFamily: 'Nunito',
            fontSize: '42px',
            fontWeight: '900',
            fill: '#fff'
        }).setOrigin(0.5).setScrollFactor(0).setDepth(5);

        this.add.text(cam.centerX + 10, cam.centerY + 50, `Your Score                ${this.score}`, {
            fontFamily: 'Nunito',
            fontSize: '42px',
            fontWeight: '900',
            fill: '#fff'
        }).setOrigin(0.5).setScrollFactor(0).setDepth(5);

        this.add.text(cam.centerX + 10, cam.centerY - 40, `Target                       ${this.targetscore}`, {
            fontFamily: 'Nunito',
            fontSize: '42px',
            fontWeight: '900',
            fill: '#fff'
        }).setOrigin(0.5).setScrollFactor(0).setDepth(5);

        const nextButton = this.add.image(cam.centerX, cam.centerY + 180, 'nxtlvl')
            .setOrigin(0.5)
            .setScale(0.5)
            .setInteractive({ pixelPerfect: true, useHandCursor: true })
            .setScrollFactor(0)
            .setDepth(5);

        nextButton.on('pointerover', () => nextButton.setScale(0.6));
        nextButton.on('pointerout', () => nextButton.setScale(0.5));
        nextButton.on('pointerdown', () => {
            this.physics.pause();
            this.scene.stop();
            this.game.events.emit('sceneComplete', this.scene.key);
        });
    }

    taskpanel() {
        const backdrop = this.add.image(0, 0, 'backdrop').setOrigin(0).setInteractive();
        const taskpanel = this.add.image(360, 640, 'taskpanel').setScale(0.4);
        this.level = this.add.text(370, 540, 'How to Play', {
            fontFamily: 'Nunito',
            fontSize: '40px',
            fill: '#fff',
            fontStyle: 'bold'
        }).setOrigin(0.5).setDepth(4);
        this.target = this.add.text(365, 740, `Target:                  ${this.targetscore}`, {
            fontFamily: 'Nunito',
            fontSize: '38px',
            fontWeight: '900',
            fill: 'white'
        }).setOrigin(0.5).setDepth(4);
        const playbtn = this.add.image(360, 850, 'playbtn1').setOrigin(0.5).setScale(0.4).setInteractive({
            pixelPerfect: true,
            useHandCursor: true
        });

        const htptext = this.add.text(370, 650, 'Tap repeatedly to fly and\n dodge oncoming obstacles', {
            fontFamily: 'Nunito',
            fontSize: '30px',
            fontWeight: '900',
            fill: 'white',
            wordWrap: { width: 600, useAdvancedWrap: true }
        }).setOrigin(0.5).setDepth(8);

        const taskpanelcontainer = this.add.container(0, 0, [backdrop, taskpanel, htptext, this.level, this.target, playbtn]).setDepth(4);
        playbtn.on('pointerover', () => playbtn.setScale(0.5));
        playbtn.on('pointerout', () => playbtn.setScale(0.4));
        playbtn.on('pointerdown', () => {
            this.input.off('pointerdown', this.handleClick, this);
            taskpanelcontainer.visible = false;
            this.time.delayedCall(100, () => {
                this.input.on('pointerdown', this.handleClick, this);
                this.startgamenow = 1;
            });
        });
    }
}
