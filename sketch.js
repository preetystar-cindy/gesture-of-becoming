let video;

// Handpose
let handposeModel;
let hands = [];

// FaceMesh
let faceMeshModel;
let faces = [];

// State machine
let state = "normal"; // normal / transforming / magical
let transformProgress = 0;
let flashAlpha = 0;

// Rock gesture detection
let rockFrames = 0;
let triggerThreshold = 8;
let triggerCooldown = 0;

// Particle systems
let sparkles = [];
let orbitParticles = [];
let magicBursts = [];
let wandTrails = [];
let hearts = [];
let frameSparkles = [];

// Stickers
let avatarSticker;
let wandSticker;

// Canvas settings
const CANVAS_W = 640;
const CANVAS_H = 480;

function preload() {
  avatarSticker = loadImage("avatar.png");
  wandSticker = loadImage("wand.png");
}

function setup() {
  createCanvas(CANVAS_W, CANVAS_H);

  video = createCapture(VIDEO);
  video.size(width, height);
  video.hide();

  imageMode(CENTER);
  textAlign(CENTER, CENTER);
  angleMode(DEGREES);
  rectMode(CORNER);

  handposeModel = ml5.handpose(video, () => {
    console.log("Handpose ready");
  });

  handposeModel.on("predict", (results) => {
    hands = results;
  });

  faceMeshModel = ml5.facemesh(video, () => {
    console.log("FaceMesh ready");
  });

  faceMeshModel.on("predict", (results) => {
    faces = results;
  });

  createFrameSparkles();
}

function draw() {
  background(12, 10, 24);

  drawMirroredVideo();
  drawSoftFilter();

  let rockDetected = false;
  if (hands.length > 0) {
    rockDetected = detectRockGesture(hands[0]);
  }

  updateGestureTrigger(rockDetected);
  updateState();

  drawBackgroundMagicOverlay();
  updateFrameSparkles();

  if (faces.length > 0) {
    drawFaceTransformation(faces[0]);
  }

  if ((state === "transforming" || state === "magical") && hands.length > 0) {
    drawWandOnHand(hands[0], transformProgress);
  }

  updateSparkles();
  updateOrbitParticles();
  updateMagicBursts();
  updateWandTrails();
  updateHearts();

  if (flashAlpha > 0) {
    noStroke();
    fill(255, flashAlpha);
    rect(0, 0, width, height);
  }

  drawUI(rockDetected);
}

/* =========================
   Base drawing
========================= */

function drawMirroredVideo() {
  push();
  translate(width, 0);
  scale(-1, 1);
  image(video, width / 2, height / 2, width, height);
  pop();
}

function drawSoftFilter() {
  noStroke();

  fill(255, 210, 235, 14);
  rect(0, 0, width, height);

  fill(255, 255, 255, 9);
  ellipse(width * 0.2, height * 0.18, 180, 180);
  ellipse(width * 0.8, height * 0.24, 170, 170);

  fill(255, 160, 230, 10);
  ellipse(width * 0.5, height * 0.75, 280, 180);

  fill(180, 140, 255, 12);
  ellipse(width * 0.5, height * 0.2, 260, 120);
}

function drawBackgroundMagicOverlay() {
  if (state !== "transforming" && state !== "magical") return;

  const p = transformProgress;
  const t = frameCount * 1.8;

  push();
  noStroke();

  for (let i = 0; i < 5; i++) {
    const alpha = 8 + 10 * p - i * 1.2;
    fill(255, 150, 230, alpha);
    let y = height * 0.2 + i * 70 + sin(t + i * 35) * 16;
    ellipse(width * 0.5, y, width * (0.7 + i * 0.16), 70 + i * 10);
  }

  for (let i = 0; i < 4; i++) {
    fill(170, 140, 255, 7 + 8 * p);
    let x = width * 0.2 + i * 140 + cos(t + i * 50) * 18;
    ellipse(x, height * 0.55, 160, 340);
  }

  pop();
}

/* =========================
   State machine
========================= */

function updateGestureTrigger(rockDetected) {
  if (triggerCooldown > 0) {
    triggerCooldown--;
  }

  if (state === "normal") {
    if (rockDetected) {
      rockFrames++;
    } else {
      rockFrames = max(0, rockFrames - 1);
    }

    if (rockFrames >= triggerThreshold && triggerCooldown <= 0) {
      startTransformation();
    }
  } else {
    rockFrames = 0;
  }
}

function startTransformation() {
  state = "transforming";
  transformProgress = 0;
  flashAlpha = 210;
  triggerCooldown = 25;
  rockFrames = 0;

  burstSparkles(120);
  spawnOrbitParticles(42);
  spawnMagicBursts(24);
  burstHearts(34);
}

function updateState() {
  if (state === "transforming") {
    transformProgress += 0.04;

    flashAlpha *= 0.88;
    if (flashAlpha < 2) flashAlpha = 0;

    if (frameCount % 2 === 0) {
      sparkles.push(
        new Sparkle(
          random(width * 0.12, width * 0.88),
          random(height * 0.1, height * 0.9),
          random(6, 15)
        )
      );
    }

    if (frameCount % 4 === 0) {
      magicBursts.push(
        new MagicBurst(
          random(width * 0.2, width * 0.8),
          random(height * 0.16, height * 0.84),
          random(26, 70)
        )
      );
    }

    if (frameCount % 3 === 0) {
      hearts.push(
        new HeartParticle(
          random(width * 0.25, width * 0.75),
          random(height * 0.25, height * 0.8),
          random(8, 18)
        )
      );
    }

    if (transformProgress >= 1) {
      transformProgress = 1;
      state = "magical";
    }
  } else if (state === "magical") {
    transformProgress = lerp(transformProgress, 1, 0.08);

    if (frameCount % 4 === 0 && faces.length > 0) {
      const faceData = getFaceData(faces[0]);
      if (faceData) {
        sparkles.push(
          new Sparkle(
            faceData.center.x + random(-faceData.faceWidth * 1.05, faceData.faceWidth * 1.05),
            faceData.center.y + random(-faceData.faceHeight * 1.35, faceData.faceHeight),
            random(5, 10)
          )
        );
      }
    }

    if (frameCount % 16 === 0 && faces.length > 0) {
      const faceData = getFaceData(faces[0]);
      if (faceData) {
        magicBursts.push(
          new MagicBurst(
            faceData.center.x + random(-faceData.faceWidth, faceData.faceWidth),
            faceData.center.y + random(-faceData.faceHeight, faceData.faceHeight * 0.9),
            random(20, 55)
          )
        );
      }
    }

    if (frameCount % 10 === 0 && faces.length > 0) {
      const faceData = getFaceData(faces[0]);
      if (faceData) {
        hearts.push(
          new HeartParticle(
            faceData.center.x + random(-faceData.faceWidth * 0.9, faceData.faceWidth * 0.9),
            faceData.center.y + random(-faceData.faceHeight * 0.7, faceData.faceHeight * 0.9),
            random(8, 16)
          )
        );
      }
    }
  } else {
    transformProgress = lerp(transformProgress, 0, 0.15);
    flashAlpha = 0;
  }
}

/* =========================
   Rock gesture detection
========================= */

function detectRockGesture(hand) {
  const lm = hand.landmarks;
  if (!lm || lm.length < 21) return false;

  const wrist = pt(lm[0]);

  const thumbExtended = isFingerExtendedByDistance(wrist, pt(lm[2]), pt(lm[4]), 25);
  const indexExtended = isFingerExtendedByDistance(wrist, pt(lm[5]), pt(lm[8]), 30);
  const middleExtended = isFingerExtendedByDistance(wrist, pt(lm[9]), pt(lm[12]), 30);
  const ringExtended = isFingerExtendedByDistance(wrist, pt(lm[13]), pt(lm[16]), 28);
  const pinkyExtended = isFingerExtendedByDistance(wrist, pt(lm[17]), pt(lm[20]), 22);

  return thumbExtended && indexExtended && !middleExtended && !ringExtended && pinkyExtended;
}

function isFingerExtendedByDistance(wrist, base, tip, threshold = 25) {
  const dBase = dist(wrist.x, wrist.y, base.x, base.y);
  const dTip = dist(wrist.x, wrist.y, tip.x, tip.y);
  return dTip > dBase + threshold;
}

function pt(arr) {
  return {
    x: arr[0],
    y: arr[1],
    z: arr[2] || 0
  };
}

function mirrorPoint(p) {
  return {
    x: width - p.x,
    y: p.y,
    z: p.z || 0
  };
}

/* =========================
   FaceMesh data
========================= */

function drawFaceTransformation(face) {
  const faceData = getFaceData(face);
  if (!faceData) return;

  const {
    center,
    forehead,
    chin,
    leftTemple,
    rightTemple,
    faceWidth,
    faceHeight
  } = faceData;

  drawIdleFaceGlow(center, faceWidth, faceHeight);

  if (state === "transforming" || state === "magical") {
    const p = transformProgress;

    drawBackMagicWaves(center, faceWidth, faceHeight, p);
    drawTransformAura(center, faceWidth, faceHeight, p);
    drawMagicRays(center, faceWidth, faceHeight, p);
    drawMagicHalo(center, faceWidth, faceHeight, p);
    drawMoonRing(center, faceWidth, faceHeight, p);
    drawAvatarReplacement(center, forehead, chin, faceWidth, faceHeight, p);
    drawFaceOutline(center, faceWidth, faceHeight, p);
    drawRibbonLight(leftTemple, rightTemple, faceWidth, faceHeight, p);
    drawFloatingMiniStars(center, faceWidth, faceHeight, p);
    drawTransformationTitle(p);
  }
}

function getFaceData(face) {
  if (!face) return null;
  if (!face.scaledMesh || face.scaledMesh.length < 468) return null;

  const mesh = face.scaledMesh.map((p) => mirrorPoint(pt(p)));

  const forehead = averagePoints(mesh, [10, 67, 103, 109, 338]);
  const chin = mesh[152];
  const center = averagePoints(mesh, [1, 2, 98, 327]);
  const leftTemple = mesh[234];
  const rightTemple = mesh[454];

  const faceWidth = dist(leftTemple.x, leftTemple.y, rightTemple.x, rightTemple.y);
  const faceHeight = dist(forehead.x, forehead.y, chin.x, chin.y);

  return {
    mesh,
    center,
    forehead,
    chin,
    leftTemple,
    rightTemple,
    faceWidth,
    faceHeight
  };
}

function averagePoints(mesh, indices) {
  let sx = 0;
  let sy = 0;

  for (let idx of indices) {
    sx += mesh[idx].x;
    sy += mesh[idx].y;
  }

  return {
    x: sx / indices.length,
    y: sy / indices.length
  };
}

/* =========================
   Visual layers
========================= */

function drawIdleFaceGlow(center, faceWidth, faceHeight) {
  noStroke();
  fill(255, 210, 235, 8);
  ellipse(center.x, center.y, faceWidth * 1.15, faceHeight * 1.45);
}

function drawBackMagicWaves(center, faceWidth, faceHeight, p) {
  push();
  translate(center.x, center.y);

  for (let i = 0; i < 4; i++) {
    noFill();
    stroke(180, 140, 255, 16 + 16 * p - i * 3);
    strokeWeight(1.6);
    beginShape();
    for (let a = 0; a <= 360; a += 12) {
      let rx = faceWidth * (1.15 + i * 0.22);
      let ry = faceHeight * (1.38 + i * 0.18);
      let wave = sin(a * 3 + frameCount * 3 + i * 42) * (8 + p * 10);
      let x = cos(a) * (rx + wave);
      let y = sin(a) * (ry + wave * 0.5);
      curveVertex(x, y);
    }
    endShape(CLOSE);
  }

  pop();
}

function drawTransformAura(center, faceWidth, faceHeight, p) {
  noStroke();

  fill(255, 180, 240, 22 + 22 * p);
  ellipse(center.x, center.y, faceWidth * (1.5 + 0.65 * p), faceHeight * (1.95 + 0.78 * p));

  fill(190, 150, 255, 14 + 20 * p);
  ellipse(center.x, center.y, faceWidth * (1.85 + 0.8 * p), faceHeight * (2.3 + 1.0 * p));

  fill(255, 255, 255, 8 + 10 * p);
  ellipse(center.x, center.y, faceWidth * (1.22 + 0.34 * p), faceHeight * (1.52 + 0.38 * p));
}

function drawMagicRays(center, faceWidth, faceHeight, p) {
  push();
  translate(center.x, center.y);

  for (let i = 0; i < 32; i++) {
    let a = i * (360 / 32) + frameCount * 1.25;
    let len = faceWidth * (1.05 + 0.28 * sin(frameCount * 3 + i * 10)) + p * 68;

    stroke(255, 240, 255, 20 + 18 * p);
    strokeWeight(1.1 + 0.7 * p);

    let x1 = cos(a) * faceWidth * 0.4;
    let y1 = sin(a) * faceHeight * 0.42;
    let x2 = cos(a) * len;
    let y2 = sin(a) * len * 0.76;

    line(x1, y1, x2, y2);
  }

  pop();
}

function drawMagicHalo(center, faceWidth, faceHeight, p) {
  push();
  translate(center.x, center.y);

  noFill();

  for (let i = 0; i < 4; i++) {
    push();
    rotate((frameCount * 0.35) * (i % 2 === 0 ? 1 : -1));
    stroke(255, 220, 255, 40 + 18 * p - i * 7);
    strokeWeight(2.4 - i * 0.35);
    ellipse(
      0,
      -faceHeight * 0.08,
      faceWidth * (1.24 + i * 0.16 + p * 0.16),
      faceHeight * (1.58 + i * 0.14 + p * 0.18)
    );
    pop();
  }

  pop();
}

function drawMoonRing(center, faceWidth, faceHeight, p) {
  push();
  translate(center.x, center.y - faceHeight * 0.08);
  rotate(frameCount * 0.55);

  for (let i = 0; i < 8; i++) {
    let a = i * 45;
    let r = faceWidth * 1.05;
    let x = cos(a) * r;
    let y = sin(a) * r * 0.72;

    drawCrescentMoon(x, y, 12 + p * 4, 255, 235, 180, 110);
  }

  pop();
}

function drawCrescentMoon(x, y, size, r, g, b, a) {
  push();
  noStroke();
  fill(r, g, b, a);
  ellipse(x, y, size, size);

  fill(255, 180, 240, a * 0.65);
  ellipse(x + size * 0.28, y - size * 0.05, size * 0.82, size * 0.82);
  pop();
}

function drawAvatarReplacement(center, forehead, chin, faceWidth, faceHeight, p) {
  if (!avatarSticker) return;

  const avatarX = center.x;
  const avatarY = center.y - faceHeight * 0.02;

  const baseW = faceWidth * 3;
  const baseH = baseW * (avatarSticker.height / avatarSticker.width);

  const floatY = sin(frameCount * 4) * (2 + 3 * p);
  const pulse = 1 + sin(frameCount * 3.2) * 0.012 * p;

  const scaleIn = easeOutBack(constrain(p, 0, 1));
  const rotationIn = (1 - p) * 22;

  push();
  imageMode(CENTER);

  noStroke();
  fill(255, 220, 245, 28 + 28 * p);
  ellipse(avatarX, avatarY, baseW * 0.98, baseH * 0.98);

  fill(255, 255, 255, 14 + 16 * p);
  ellipse(avatarX, avatarY, baseW * 0.82, baseH * 0.82);

  translate(avatarX, avatarY + floatY);
  rotate(rotationIn);
  scale(scaleIn * pulse);

  tint(255, 120 + 135 * p);
  image(avatarSticker, 0, 0, baseW, baseH);
  noTint();

  pop();
}

function drawFaceOutline(center, faceWidth, faceHeight, p) {
  noFill();

  for (let i = 0; i < 5; i++) {
    stroke(255, 180, 240, 40 + 28 * p - i * 8);
    strokeWeight(3 - i * 0.4);
    ellipse(
      center.x,
      center.y,
      faceWidth * (1.06 + i * 0.1 + 0.12 * p),
      faceHeight * (1.42 + i * 0.1 + 0.14 * p)
    );
  }
}

function drawRibbonLight(leftTemple, rightTemple, faceWidth, faceHeight, p) {
  push();
  noFill();
  strokeWeight(2.1);

  const t = frameCount * 3.2;

  for (let i = 0; i < 3; i++) {
    stroke(255, 190, 240, 40 + 38 * p - i * 6);
    beginShape();
    for (let a = 0; a <= 180; a += 10) {
      const x = map(a, 0, 180, leftTemple.x - faceWidth * 0.18, rightTemple.x + faceWidth * 0.18);
      const y =
        leftTemple.y - faceHeight * (0.62 + i * 0.08) -
        sin(a * 2.2 + t + i * 32) * (8 + 10 * p);
      curveVertex(x, y);
    }
    endShape();
  }

  pop();
}

function drawFloatingMiniStars(center, faceWidth, faceHeight, p) {
  push();
  translate(center.x, center.y);

  for (let i = 0; i < 14; i++) {
    let a = i * (360 / 14) + frameCount * (1.15 + i * 0.02);
    let r = faceWidth * (0.82 + (i % 4) * 0.14) + sin(frameCount * 2 + i * 30) * 8;
    let x = cos(a) * r;
    let y = sin(a) * r * 0.78 - faceHeight * 0.05;

    noStroke();
    fill(255, 235, 170, 80 + 70 * p);
    star(x, y, 2, 5 + p * 2.4, 5);
  }

  pop();
}

/* =========================
   Wand
========================= */

function drawWandOnHand(hand, p) {
  if (!wandSticker || !hand.landmarks || hand.landmarks.length < 21) return;

  const wrist = mirrorPoint(pt(hand.landmarks[0]));
  const indexBase = mirrorPoint(pt(hand.landmarks[5]));
  const indexTip = mirrorPoint(pt(hand.landmarks[8]));

  const anchorX = lerp(wrist.x, indexBase.x, 0.58);
  const anchorY = lerp(wrist.y, indexBase.y, 0.58);

  const angle = atan2(indexTip.y - wrist.y, indexTip.x - wrist.x);
  const wandW = dist(wrist.x, wrist.y, indexTip.x, indexTip.y) * 1.55;
  const wandH = wandW * (wandSticker.height / wandSticker.width);

  push();
  translate(anchorX, anchorY);
  rotate(angle + 15);

  tint(255, 150 + 105 * p);
  image(wandSticker, 0, 0, wandW, wandH);
  noTint();

  for (let i = 0; i < 6; i++) {
    noStroke();
    fill(255, 235, 180, 120);
    star(random(-12, 12), random(-12, 12), 2, 5, 5);
  }

  pop();

  if (frameCount % 2 === 0) {
    wandTrails.push(
      new WandTrail(
        anchorX + random(-6, 6),
        anchorY + random(-6, 6),
        random(6, 12)
      )
    );
  }
}

function drawTransformationTitle(p) {
  push();
  fill(255, 245);
  textSize(18 + 10 * p);
  text("MAGICAL AVATAR MODE ✨", width / 2, 36);

  fill(255, 195, 235, 135);
  textSize(10 + 4 * p);
  text("rock gesture activated", width / 2, 58);
  pop();
}

/* =========================
   Particle systems
========================= */

class Sparkle {
  constructor(x, y, size = 8) {
    this.x = x;
    this.y = y;
    this.vx = random(-1.8, 1.8);
    this.vy = random(-2.5, -0.4);
    this.size = size;
    this.life = 255;
    this.angle = random(360);
    this.spin = random(-5, 5);
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.angle += this.spin;
    this.life -= 5;
  }

  display() {
    push();
    translate(this.x, this.y);
    rotate(this.angle);
    noStroke();
    fill(255, 230, 130, this.life);
    star(0, 0, this.size * 0.4, this.size, 5);

    fill(255, 255, 255, this.life * 0.5);
    ellipse(0, 0, this.size * 0.4, this.size * 0.4);
    pop();
  }

  dead() {
    return this.life <= 0;
  }
}

class OrbitParticle {
  constructor(angleOffset, radius, size) {
    this.angle = angleOffset;
    this.radius = radius;
    this.size = size;
    this.speed = random(0.5, 1.6);
  }

  update(centerX, centerY) {
    this.angle += this.speed;
    this.x = centerX + cos(this.angle) * this.radius;
    this.y = centerY + sin(this.angle) * this.radius * 0.72;
  }

  display() {
    push();
    noStroke();
    fill(255, 245, 180, 115);
    ellipse(this.x, this.y, this.size, this.size);
    fill(255, 255, 255, 82);
    ellipse(this.x, this.y, this.size * 0.5, this.size * 0.5);
    pop();
  }
}

class MagicBurst {
  constructor(x, y, r) {
    this.x = x;
    this.y = y;
    this.r = r;
    this.life = 160;
    this.grow = random(1.8, 3.5);
  }

  update() {
    this.r += this.grow;
    this.life -= 4;
  }

  display() {
    push();
    noFill();
    stroke(255, 220, 255, this.life);
    strokeWeight(1.6);
    ellipse(this.x, this.y, this.r, this.r);

    stroke(180, 150, 255, this.life * 0.7);
    ellipse(this.x, this.y, this.r * 1.25, this.r * 0.82);
    pop();
  }

  dead() {
    return this.life <= 0;
  }
}

class WandTrail {
  constructor(x, y, size) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.life = 180;
    this.vx = random(-0.6, 0.6);
    this.vy = random(-1.2, -0.2);
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.life -= 7;
    this.size *= 0.985;
  }

  display() {
    push();
    noStroke();
    fill(255, 230, 180, this.life);
    ellipse(this.x, this.y, this.size, this.size);
    fill(255, 255, 255, this.life * 0.55);
    ellipse(this.x, this.y, this.size * 0.4, this.size * 0.4);
    pop();
  }

  dead() {
    return this.life <= 0 || this.size < 1;
  }
}

class HeartParticle {
  constructor(x, y, size) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.life = 220;
    this.vx = random(-1.2, 1.2);
    this.vy = random(-2.2, -0.7);
    this.angle = random(360);
    this.spin = random(-3, 3);
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.angle += this.spin;
    this.life -= 4.5;
  }

  display() {
    push();
    translate(this.x, this.y);
    rotate(this.angle);
    noStroke();
    fill(255, 150, 210, this.life);
    drawHeart(0, 0, this.size);
    fill(255, 220, 245, this.life * 0.45);
    drawHeart(0, 0, this.size * 0.55);
    pop();
  }

  dead() {
    return this.life <= 0;
  }
}

class FrameSparkle {
  constructor(x, y) {
    this.baseX = x;
    this.baseY = y;
    this.phase = random(360);
    this.size = random(3, 7);
  }

  display() {
    if (state !== "transforming" && state !== "magical") return;
    let alpha = 70 + sin(frameCount * 4 + this.phase) * 40;
    push();
    noStroke();
    fill(255, 245, 200, alpha);
    star(this.baseX, this.baseY, this.size * 0.45, this.size, 5);
    pop();
  }
}

function burstSparkles(count = 50) {
  for (let i = 0; i < count; i++) {
    sparkles.push(
      new Sparkle(
        random(width),
        random(height),
        random(5, 12)
      )
    );
  }
}

function spawnOrbitParticles(count = 20) {
  orbitParticles = [];
  for (let i = 0; i < count; i++) {
    orbitParticles.push(
      new OrbitParticle(
        random(360),
        random(70, 155),
        random(4, 10)
      )
    );
  }
}

function spawnMagicBursts(count = 12) {
  magicBursts = [];
  for (let i = 0; i < count; i++) {
    magicBursts.push(
      new MagicBurst(
        random(width * 0.2, width * 0.8),
        random(height * 0.18, height * 0.82),
        random(20, 60)
      )
    );
  }
}

function burstHearts(count = 20) {
  for (let i = 0; i < count; i++) {
    hearts.push(
      new HeartParticle(
        random(width * 0.2, width * 0.8),
        random(height * 0.25, height * 0.85),
        random(8, 18)
      )
    );
  }
}

function createFrameSparkles() {
  frameSparkles = [];
  for (let i = 20; i < width - 20; i += 36) {
    frameSparkles.push(new FrameSparkle(i, 18));
    frameSparkles.push(new FrameSparkle(i, height - 18));
  }
  for (let j = 54; j < height - 54; j += 34) {
    frameSparkles.push(new FrameSparkle(18, j));
    frameSparkles.push(new FrameSparkle(width - 18, j));
  }
}

function updateSparkles() {
  for (let i = sparkles.length - 1; i >= 0; i--) {
    sparkles[i].update();
    sparkles[i].display();

    if (sparkles[i].dead()) {
      sparkles.splice(i, 1);
    }
  }
}

function updateOrbitParticles() {
  if ((state !== "transforming" && state !== "magical") || faces.length === 0) return;

  const faceData = getFaceData(faces[0]);
  if (!faceData) return;

  const cx = faceData.center.x;
  const cy = faceData.center.y - faceData.faceHeight * 0.05;

  for (let p of orbitParticles) {
    p.update(cx, cy);
    p.display();
  }
}

function updateMagicBursts() {
  for (let i = magicBursts.length - 1; i >= 0; i--) {
    magicBursts[i].update();
    magicBursts[i].display();

    if (magicBursts[i].dead()) {
      magicBursts.splice(i, 1);
    }
  }
}

function updateWandTrails() {
  for (let i = wandTrails.length - 1; i >= 0; i--) {
    wandTrails[i].update();
    wandTrails[i].display();

    if (wandTrails[i].dead()) {
      wandTrails.splice(i, 1);
    }
  }
}

function updateHearts() {
  for (let i = hearts.length - 1; i >= 0; i--) {
    hearts[i].update();
    hearts[i].display();

    if (hearts[i].dead()) {
      hearts.splice(i, 1);
    }
  }
}

function updateFrameSparkles() {
  if (state !== "transforming" && state !== "magical") return;

  push();
  noFill();
  stroke(255, 220, 245, 45 + 20 * transformProgress);
  strokeWeight(2);
  rect(10, 10, width - 20, height - 20, 16);
  pop();

  for (let s of frameSparkles) {
    s.display();
  }
}

/* =========================
   UI
========================= */

function drawUI(rockDetected) {
  noStroke();
  fill(0, 135);
  rect(12, height - 54, width - 24, 38, 12);

  fill(255);
  textSize(15);

  if (state === "magical") {
    text("Transformation complete: magical avatar mode ✨", width / 2, height - 35);
  } else if (state === "transforming") {
    text("Transforming...", width / 2, height - 35);
  } else if (rockDetected) {
    text("Rock gesture detected. Preparing transformation...", width / 2, height - 35);
  } else {
    text("Show the rock gesture: thumb + index + pinky extended", width / 2, height - 35);
  }

  fill(255, 180);
  textSize(12);
  text(`state: ${state}`, 56, 18);
}

/* =========================
   Utility shapes
========================= */

function star(x, y, radius1, radius2, npoints) {
  let angle = 360 / npoints;
  let halfAngle = angle / 2;

  beginShape();
  for (let a = -90; a < 270; a += angle) {
    let sx = x + cos(a) * radius2;
    let sy = y + sin(a) * radius2;
    vertex(sx, sy);

    sx = x + cos(a + halfAngle) * radius1;
    sy = y + sin(a + halfAngle) * radius1;
    vertex(sx, sy);
  }
  endShape(CLOSE);
}

function drawHeart(x, y, size) {
  beginShape();
  vertex(x, y + size * 0.3);
  bezierVertex(
    x - size * 0.9, y - size * 0.35,
    x - size * 0.65, y - size * 1.05,
    x, y - size * 0.45
  );
  bezierVertex(
    x + size * 0.65, y - size * 1.05,
    x + size * 0.9, y - size * 0.35,
    x, y + size * 0.3
  );
  endShape(CLOSE);
}

function easeOutBack(x) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * pow(x - 1, 3) + c1 * pow(x - 1, 2);
}