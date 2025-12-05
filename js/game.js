class MainScene extends Phaser.Scene {
    constructor() {
        super('MainScene');
    }

    preload() {
        // 🔊 Áudios
        this.load.audio('bgm', 'assets/audio/bgm.mp3');
        this.load.audio('s_collect', 'assets/audio/collect.mp3');
        this.load.audio('s_hit', 'assets/audio/hit.mp3');

        // 🖼️ Imagens
        this.load.image('bg', 'assets/img/bg.png');
        this.load.video('bgvideo', 'assets/img/bg.mp4', 'canplaythrough', false, true);
        this.load.image('player', 'assets/img/player.png');
        this.load.image('carta', 'assets/img/carta.png');
        this.load.image('obstaculo', 'assets/img/obstaculo.png');
    }

    create() {
        const { width, height } = this.scale;

        // 🔹 Fundo ESTÁTICO sempre preenchendo a tela
        const bg = this.add.image(width / 2, height / 2, 'bg');
        bg.setDisplaySize(width, height);
        bg.setDepth(-11);

        // Flag de controle pra não iniciar o jogo duas vezes
        this.jogoIniciado = false;

        // 🔹 Se tiver vídeo, espera ele ficar pronto pra iniciar o jogo
        if (this.cache.video && this.cache.video.exists('bgvideo')) {
            const video = this.add.video(width / 2, height / 2, 'bgvideo');
            video.setDepth(-10);
            video.setLoop(true);
            video.setAlpha(0);
            video.play(true);

            video.on('playing', () => {
                video.setDisplaySize(width, height);

                // Fade-in suave opcional
                this.tweens.add({
                    targets: video,
                    alpha: 1,
                    duration: 400
                });

                // 🔥 Só agora o jogo começa de verdade
                this.iniciarJogo();
            });
        } else {
            console.warn('Vídeo "bgvideo" não carregado. Iniciando jogo com fundo estático.');
            // Sem vídeo? Começa o jogo direto
            this.iniciarJogo();
        }
    }

    iniciarJogo() {
        if (this.jogoIniciado) return; // garante que só entra uma vez
        this.jogoIniciado = true;

        const { width, height } = this.scale;

        // 🔹 Estado do jogo
        this.vidas = 3;
        this.cartasColetadas = 0;
        this.metaCartas = 10;
        this.gameOver = false;
        this.vitoria = false;
        this.ultimoXCarta = null;
        this.ultimaFoiCarta = false;

        // 🔊 Música de fundo
        if (this.cache.audio.exists('bgm')) {
            this.bgm = this.sound.add('bgm', { loop: true, volume: 0.4 });
            this.bgm.play();
        } else {
            console.warn('Áudio "bgm" não carregado. Jogo seguirá sem música.');
        }

        // 🔊 SFX
        this.sfxCollect = this.cache.audio.exists('s_collect')
            ? this.sound.add('s_collect', { volume: 0.7 })
            : null;

        this.sfxHit = this.cache.audio.exists('s_hit')
            ? this.sound.add('s_hit', { volume: 0.8 })
            : null;

        // 🔹 Chão invisível
        this.ground = this.add.rectangle(width / 2, height - 40, width, 80, 0xffffff, 0);
        this.physics.add.existing(this.ground, true);

        // 🔹 Player
        this.player = this.physics.add.image(width / 2, height - 120, 'player');
        this.player.setCollideWorldBounds(true);
        this.physics.add.collider(this.player, this.ground);
        this.player.body.setSize(this.player.width * 0.6, this.player.height * 0.8, true);

        // 🔹 Controles PC
        this.cursors = this.input.keyboard.createCursorKeys();
        this.playerSpeed = 300;

        // 🔹 Controles Mobile
        this.movingLeft = false;
        this.movingRight = false;
        this.createTouchControls(width, height);

        // 🔹 Grupos
        this.cartas = this.physics.add.group();
        this.obstaculos = this.physics.add.group();

        // 🔹 Overlaps
        this.physics.add.overlap(this.player, this.cartas, this.pegarCarta, null, this);
        this.physics.add.overlap(this.player, this.obstaculos, this.levarDano, null, this);

        // 🔹 Timer de spawn
        this.spawnTimer = this.time.addEvent({
            delay: 700,
            callback: this.spawnObjeto,
            callbackScope: this,
            loop: true
        });

        // 🔹 HUD
        this.textVidas = this.add.text(20, 20, '', {
            fontFamily: 'Poppins',
            fontSize: '22px',
            color: '#ffffff',
            backgroundColor: '#00000088'
        }).setPadding(10, 6);

        this.textCartas = this.add.text(20, 60, '', {
            fontFamily: 'Poppins',
            fontSize: '22px',
            color: '#ffffff',
            backgroundColor: '#00000088'
        }).setPadding(10, 6);

        this.textVidas.setShadow(2, 2, '#000000', 4, false, true);
        this.textCartas.setShadow(2, 2, '#000000', 4, false, true);

        this.msgCentral = null;

        this.atualizarHUD();
    }

    // 🔹 Cria controles de toque (mobile)
    createTouchControls(width, height) {
        // Áreas grandes invisíveis
        this.leftZone = this.add.rectangle(
            width * 0.25,
            height * 0.7,
            width * 0.5,
            height * 0.6,
            0x000000,
            0 // totalmente invisível
        )
            .setScrollFactor(0)
            .setDepth(999)
            .setInteractive();

        this.rightZone = this.add.rectangle(
            width * 0.75,
            height * 0.7,
            width * 0.5,
            height * 0.6,
            0x000000,
            0 // totalmente invisível
        )
            .setScrollFactor(0)
            .setDepth(999)
            .setInteractive();

        // Eventos da esquerda
        this.leftZone.on('pointerdown', () => {
            this.movingLeft = true;
        });

        this.leftZone.on('pointerup', () => {
            this.movingLeft = false;
        });

        this.leftZone.on('pointerout', () => {
            this.movingLeft = false;
        });

        this.leftZone.on('pointerupoutside', () => {
            this.movingLeft = false;
        });

        // Eventos da direita
        this.rightZone.on('pointerdown', () => {
            this.movingRight = true;
        });

        this.rightZone.on('pointerup', () => {
            this.movingRight = false;
        });

        this.rightZone.on('pointerout', () => {
            this.movingRight = false;
        });

        this.rightZone.on('pointerupoutside', () => {
            this.movingRight = false;
        });
    }

    // Spawn de cartas ou obstáculos
    spawnObjeto() {
        if (this.gameOver || this.vitoria) return;

        const { width } = this.scale;

        const chanceCarta = 0.3;
        let isCarta = Math.random() < chanceCarta;

        // 🚫 NUNCA deixar cair carta logo após outra carta
        if (this.ultimaFoiCarta && isCarta) {
            isCarta = false;
        }

        if (isCarta) {
            // 🔹 Garantir que a carta não caia quase no mesmo lugar da anterior
            const margemMinima = 80;
            let x;
            let tentativas = 0;

            do {
                x = Phaser.Math.Between(50, width - 50);
                tentativas++;
            } while (
                this.ultimoXCarta !== null &&
                Math.abs(x - this.ultimoXCarta) < margemMinima &&
                tentativas < 10
            );

            this.ultimoXCarta = x;
            this.ultimaFoiCarta = true; // marca que a última foi carta

            const y = -50;
            const carta = this.physics.add.image(x, y, 'carta');
            carta.setVelocityY(Phaser.Math.Between(220, 360));
            carta.setCollideWorldBounds(false);
            this.cartas.add(carta);

        } else {
            // Obstáculo
            const x = Phaser.Math.Between(50, width - 50);
            const y = -50;

            this.ultimaFoiCarta = false; // última NÃO foi carta

            const obst = this.physics.add.image(x, y, 'obstaculo');
            obst.setVelocityY(Phaser.Math.Between(240, 400));
            obst.setCollideWorldBounds(false);
            this.obstaculos.add(obst);
        }
    }

    // Coletar carta
    pegarCarta(player, carta) {
        if (this.gameOver || this.vitoria) return;

        carta.destroy();
        this.cartasColetadas++;
        this.atualizarHUD();

        if (this.sfxCollect) {
            this.sfxCollect.play();
        }

        if (this.cartasColetadas >= this.metaCartas) {
            this.vitoria = true;
            this.fimDeJogo(true);
        }
    }

    // Levar dano
    levarDano(player, obst) {
        if (this.gameOver || this.vitoria) return;

        obst.destroy();
        this.vidas--;
        this.atualizarHUD();

        if (this.sfxHit) {
            this.sfxHit.play();
        }

        if (this.vidas <= 0) {
            this.vidas = 0;
            this.cartasColetadas = 0;
            this.gameOver = true;
            this.atualizarHUD();
            this.fimDeJogo(false);
        }
    }

    atualizarHUD() {
        this.textVidas.setText(`Vidas: ${this.vidas}`);
        this.textCartas.setText(`Cartas: ${this.cartasColetadas} / ${this.metaCartas}`);
    }

    // Modal de fim de jogo
    fimDeJogo(vitoria) {
        const { width, height } = this.scale;

        this.spawnTimer.paused = true;

        // Overlay escurecendo a tela
        const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.6);
        overlay.setDepth(10);

        let textoPrincipal;
        let textoSecundario;

        if (vitoria) {
            textoPrincipal = 'Você coletou todas as cartas do nosso amor! 💌';
            textoSecundario =
                'Cada carta é um pedacinho da nossa história.\n\n' +
                'Obrigado por caminhar comigo, por cada riso, cada conversa\n' +
                'e por transformar a minha vida em algo muito mais especial.\n\n' +
                'Sem você, tudo o que está prestes a acontecer não seria possível, eu sou enternamente grato!\n\n' +
                'Feliz 7 anos, meu amor. 💖';
        } else {
            textoPrincipal = 'Você perdeu todas as vidas! 😢';
            textoSecundario =
                'Mas o amor sempre dá um jeito de recomeçar.\n\n' +
                'Tenta de novo e pega todas as cartas!';
        }

        const titulo = this.add.text(width / 2, height / 2 - 140, textoPrincipal, {
            fontFamily: 'Poppins',
            fontSize: '28px',
            color: '#ffe4f7',
            align: 'center',
            wordWrap: { width: width - 80 }
        }).setOrigin(0.5).setDepth(11);

        titulo.setShadow(2, 2, '#ff4f8b', 6, false, true);

        const tituloBottom = titulo.y + titulo.height / 2;

        const mensagem = this.add.text(width / 2, height / 2 + 10, textoSecundario, {
            fontFamily: 'Poppins',
            fontSize: '20px',
            color: '#ffffff',
            align: 'center',
            wordWrap: { width: width - 120 }
        }).setOrigin(0.5).setDepth(11);

        const dica = this.add.text(width / 2, height / 2 + 140, 'Pressione ESPAÇO', {
            fontFamily: 'Poppins',
            fontSize: '18px',
            color: '#ffd1e3'
        }).setOrigin(0.5).setDepth(11);

        dica.setShadow(2, 2, '#000000', 4, false, true);

        // 🔁 Função única de restart (corrige bug da música duplicada)
        const restart = () => {
            if (this.bgm && this.bgm.isPlaying) {
                this.bgm.stop();
            }
            this.scene.restart();
        };

        // ESPAÇO (PC)
        this.input.keyboard.once('keydown-SPACE', restart);

        // Toque na tela (mobile)
        overlay.setInteractive();
        overlay.once('pointerdown', restart);
    }

    update(time, delta) {

        // 🔹 Garantir que só atualiza depois do vídeo iniciar o jogo
        if (!this.jogoIniciado || !this.player || !this.player.body) {
            return;
        }

        const body = this.player.body;
        const { height } = this.scale;

        if (this.gameOver || this.vitoria) {
            body.setVelocityX(0);
            return;
        }

        body.setVelocityX(0);

        // 🔹 Input combinado: PC + mobile
        const moveLeft = this.cursors.left.isDown || this.movingLeft;
        const moveRight = this.cursors.right.isDown || this.movingRight;

        if (moveLeft && !moveRight) {
            body.setVelocityX(-this.playerSpeed);
            this.player.setFlipX(true);
        } else if (moveRight && !moveLeft) {
            body.setVelocityX(this.playerSpeed);
            this.player.setFlipX(false);
        }

        // 🔹 Remove objetos fora da tela
        this.cartas.getChildren().forEach(carta => {
            if (carta.y > height + 60) carta.destroy();
        });

        this.obstaculos.getChildren().forEach(obst => {
            if (obst.y > height + 60) obst.destroy();
        });
    }

}

// Config
const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 800 },
            debug: false
        }
    },
    scene: [MainScene]
};

new Phaser.Game(config);
