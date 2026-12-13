import * as T from "./vendor/three.module.min.js";

const colors = {
  freeze: {
    outer: 0x2674ff,
    middle: 0x37dbff,
    core: 0xeaffff,
  },
  burn: { outer: 0xc72622, middle: 0xff8619, core: 0xfff3b5 },
};
const axis = new T.Vector3(0, 1, 0),
  surfaceAxis = new T.Vector3(0, 0, 1);

function stampTexture(mode) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 160;
  const c = canvas.getContext("2d"),
    ice = mode === "freeze";
  const g = c.createRadialGradient(80, 80, 1, 80, 80, 78);
  for (const [at, color] of ice
    ? [
        [0, "#e4ffffdd"],
        [0.3, "#99e6f7bb"],
        [0.63, "#62b9da72"],
        [1, "#579fc800"],
      ]
    : [
        [0, "#2a1719ee"],
        [0.27, "#49271cdb"],
        [0.46, "#9e482e90"],
        [0.7, "#693d2635"],
        [1, "#693d2600"],
      ])
    g.addColorStop(at, color);
  c.fillStyle = g;
  c.fillRect(0, 0, 160, 160);
  c.translate(80, 80);
  for (let i = 0; i < (ice ? 6 : 13); i++) {
    c.save();
    c.rotate(i * (ice ? Math.PI / 3 : 2.4));
    c.strokeStyle = ice ? "#eaffffde" : "#e99c4288";
    c.lineWidth = ice ? 2.6 : 1.4;
    c.beginPath();
    if (ice) {
      c.moveTo(0, 0);
      c.lineTo(0, -65);
      for (const n of [24, 38, 51])
        for (const side of [-1, 1]) {
          c.moveTo(0, -n);
          c.lineTo(side * (66 - n) * 0.38, -n - 11);
        }
    } else {
      const r = 15 + ((i * 7) % 24);
      c.moveTo(0, -r);
      c.lineTo(5, -r - 7);
      c.lineTo(2, -r - 12);
    }
    c.stroke();
    c.restore();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function streamMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      clock: { value: 0 },
      ice: { value: 1 },
      outer: { value: new T.Color() },
      mid: { value: new T.Color() },
      core: { value: new T.Color() },
    },
    vertexShader: `varying vec2 st; varying vec3 eye,norm,along;
      uniform float clock; uniform float ice;
      void main(){st=uv;vec3 p=position;float wobble=sin(uv.y*30.-clock*10.+uv.x*18.85);
        p.xz*=1.+(1.-ice)*.07*wobble;
        vec4 v=modelViewMatrix*vec4(p,1.);eye=-v.xyz;norm=normalMatrix*normal;along=normalize((modelViewMatrix*vec4(0.,1.,0.,0.)).xyz);
        gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec2 st; varying vec3 eye,norm,along;
      uniform float clock,ice;uniform vec3 outer,mid,core;
      void main(){float face=clamp(abs(dot(normalize(eye-along*dot(eye,along)),normalize(norm))),0.,1.);
        float phase=st.y*52.-clock*12.+st.x*6.283*3.;
        float ribbon=pow(.5+.5*cos(phase),5.);
        float streak=pow(.5+.5*sin(st.x*6.283*7.+st.y*19.-clock*4.),8.);
        vec3 tint=mix(outer,mid,.22+.45*ribbon+.28*face);
        tint=mix(tint,core,pow(face,12.)*.86+.12*streak);
        gl_FragColor=vec4(tint,(.15+.5*face+.18*ribbon)*smoothstep(0.,.16,face));
        #include <colorspace_fragment>
      }`,
  });
}
export class PalmEffects {
  constructor(scene) {
    this.scene = scene;
    this.clock = 0;
    this.emit = 0;
    this.stream = new T.Mesh(
      new T.CylinderGeometry(0.1, 0.155, 1, 24, 36, true),
      streamMaterial(),
    );
    this.sparkle = new T.Mesh(
      new T.CylinderGeometry(0.027, 0.05, 1, 14, 1, true),
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    this.impact = new T.Group();
    this.hotspot = new T.Mesh(
      new T.SphereGeometry(0.105, 14, 10),
      new T.MeshBasicMaterial(),
    );
    this.impact.add(this.hotspot);
    this.light = new T.PointLight(0xffffff, 0, 3.4, 1.5);
    // Keep a stable light count so toggling the palm does not recompile yard materials.
    scene.add(this.light);
    this.ripple = new T.Mesh(
      new T.RingGeometry(0.3, 0.335, 40),
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.impact.add(this.ripple);
    scene.add(this.stream, this.sparkle, this.impact);
    this.marks = { freeze: stampTexture("freeze"), burn: stampTexture("burn") };
    const disc = new T.PlaneGeometry(1, 1);
    this.prints = Array.from({ length: 32 }, () => {
      const m = new T.Mesh(
        disc,
        new T.MeshBasicMaterial({
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      scene.add(m);
      return { m, ttl: 0 };
    });
    this.printIndex = 0;
    this.particles = new T.InstancedMesh(
      new T.OctahedronGeometry(1, 0),
      new T.MeshBasicMaterial(),
      72,
    );
    this.particles.frustumCulled = false;
    this.particles.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.particles.count = 0;
    scene.add(this.particles);
    this.sparks = Array.from({ length: 72 }, () => ({
      p: new T.Vector3(),
      v: new T.Vector3(),
      ttl: 0,
    }));
    this.sparkIndex = 0;
    this.particleColor = new T.Color();
    this.transform = new T.Object3D();
    this.direction = new T.Vector3();
    this.lastPrint = new T.Vector3(Infinity, 0, 0);
    this.reset();
  }
  reset() {
    this.stream.visible = this.sparkle.visible = this.impact.visible = false;
    for (const p of this.prints) {
      p.ttl = 0;
      p.m.visible = false;
    }
    for (const s of this.sparks) s.ttl = 0;
    this.particles.count = 0;
    this.light.intensity = 0;
    this.lastPrint.x = Infinity;
  }
  spark(hit, ice) {
    const s = this.sparks[this.sparkIndex++ % this.sparks.length];
    s.p.copy(hit.point);
    s.v
      .set(
        (Math.random() - 0.5) * 2.9,
        Math.random() * 2.7 + 0.7,
        (Math.random() - 0.5) * 2.9,
      )
      .addScaledVector(hit.normal, 0.9);
    s.age = 0;
    s.ttl = 0.25 + Math.random() * 0.42;
    s.ice = ice;
    s.size = 0.025 + Math.random() * 0.038;
    s.seed = Math.random() * 8;
    s.color =
      Math.random() > 0.47
        ? colors[ice ? "freeze" : "burn"].middle
        : colors[ice ? "freeze" : "burn"].core;
  }
  draw(hit, origin, mode, dt) {
    this.clock += dt;
    this.stream.visible = this.sparkle.visible = this.impact.visible = !!hit;
    this.light.intensity = hit ? 4 : 0;
    if (hit) {
      const ice = mode === "freeze",
        c = colors[mode],
        d = this.direction.subVectors(hit.point, origin),
        len = d.length();
      d.normalize();
      this.stream.position.copy(origin).lerp(hit.point, 0.5);
      this.stream.scale.set(1, len, 1);
      this.stream.quaternion.setFromUnitVectors(axis, d);
      this.sparkle.position.copy(this.stream.position);
      this.sparkle.scale.copy(this.stream.scale);
      this.sparkle.quaternion.copy(this.stream.quaternion);
      this.sparkle.material.color.setHex(c.core);
      const u = this.stream.material.uniforms;
      u.clock.value = this.clock;
      u.ice.value = Number(ice);
      u.mid.value.setHex(c.middle);
      u.outer.value.setHex(c.outer);
      u.core.value.setHex(c.core);
      this.impact.position.copy(hit.point).addScaledVector(hit.normal, 0.023);
      this.hotspot.material.color.setHex(c.core);
      this.light.position.copy(hit.point).addScaledVector(hit.normal, 0.42);
      this.light.color.setHex(c.middle);
      this.ripple.quaternion.setFromUnitVectors(surfaceAxis, hit.normal);
      const phase = (this.clock * (ice ? 2.1 : 3.5)) % 1;
      this.ripple.scale.setScalar(0.55 + phase * 1.35);
      this.ripple.material.color.setHex(c.middle);
      this.ripple.material.opacity = (1 - phase) * 0.85;
      this.emit += dt * (ice ? 32 : 48);
      while (this.emit >= 1) {
        this.spark(hit, ice);
        this.emit--;
      }
      if (!hit.body) {
        let mark =
          this.prints[
            (this.printIndex + this.prints.length - 1) % this.prints.length
          ];
        if (
          !mark.ttl ||
          !mark.m.visible ||
          this.lastMode !== mode ||
          this.lastPrint.distanceToSquared(hit.point) > 0.12
        ) {
          mark = this.prints[this.printIndex++ % this.prints.length];
          mark.m.material.map = this.marks[mode];
          mark.m.position.copy(hit.point);
          mark.m.position.y = 0.017 + (this.printIndex % 32) * 0.0001;
          mark.m.rotation.z = this.printIndex * 2.4;
          mark.m.scale.setScalar(ice ? 1.12 : 1);
          mark.m.visible = true;
          this.lastPrint.copy(hit.point);
          this.lastMode = mode;
        }
        mark.ttl = ice ? 3.4 : 4.8;
      }
    }
    for (const p of this.prints)
      if (p.ttl > 0) {
        p.ttl -= dt;
        p.m.visible = p.ttl > 0;
        p.m.material.opacity = 0.72 * Math.min(1, Math.max(0, p.ttl) / 1.3);
      }
    let count = 0;
    const t = this.transform;
    for (const s of this.sparks)
      if (s.ttl > 0) {
        s.age += dt;
        s.ttl -= dt;
        s.p.addScaledVector(s.v, dt);
        s.v.y -= dt * (s.ice ? 4 : 2.4);
        t.position.copy(s.p);
        t.rotation.set(s.seed + s.age * 5, s.age * 6, s.seed);
        const r = s.size * Math.min(1, Math.max(0, s.ttl) * 8);
        t.scale.set(r, r * (s.ice ? 1.8 : 2.8), r);
        t.updateMatrix();
        this.particles.setMatrixAt(count, t.matrix);
        this.particles.setColorAt(count, this.particleColor.setHex(s.color));
        count++;
      }
    this.particles.count = count;
    this.particles.instanceMatrix.needsUpdate = true;
    if (this.particles.instanceColor)
      this.particles.instanceColor.needsUpdate = true;
  }
}
