// Four discrete breathing poses rendered from each existing standing frame.
// Keep the lower legs and frame dimensions fixed so Arcade collision never bobs.
function createPlayerIdleAnimations(scene, playerConfig) {
    const key = 'astronaut-idle';
    const { frameWidth: width, frameHeight: height, directionRows } = playerConfig;
    const offsets = [0, 4, 8, 4];
    if (!scene.textures.exists(key)) {
        const texture = scene.textures.createCanvas(key, width * offsets.length,
            height * Object.keys(directionRows).length);
        const context = texture.getContext();
        const source = scene.textures.get('astronaut').getSourceImage();
        const waist = Math.round(height * 0.72);
        context.imageSmoothingEnabled = false;
        for (const row of Object.values(directionRows)) {
            offsets.forEach((offset, pose) => {
                const x = pose * width, y = row * height;
                // Compress the upper suit by less than one displayed pixel.
                context.drawImage(source, 0, row * height, width, waist,
                    x, y + offset, width, waist - offset);
                context.drawImage(source, 0, row * height + waist, width, height - waist,
                    x, y + waist, width, height - waist);
                texture.add(row * offsets.length + pose, 0, x, y, width, height);
            });
        }
        texture.refresh();
    }
    for (const [direction, row] of Object.entries(directionRows)) {
        const animation = `idle-${direction}`;
        if (!scene.anims.exists(animation)) scene.anims.create({
            key: animation,
            frames: offsets.map((_, pose) => ({ key, frame: row * offsets.length + pose })),
            frameRate: 3,
            repeat: -1
        });
    }
}
