/* Visiocolor — three display mannequins (the Visiocolor model studio's mannequin.glb) wearing the AI patterns.
   T-shirt + trousers, shirt + trousers, dress. Patterns are laid on with tri-planar mapping in the
   mannequin's own space at true scale, so the print never swims while the mannequins turn.
     VisioMannequins.create(canvas, patterns) → { setPattern(i), frame(p), ready }                  */
(function (global) {
  'use strict';
  function create(canvas, pats, onReady) {
    const T = global.THREE; if (!T || !T.GLTFLoader) return null;
    const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 50);
    // light: warm key, cool fill, rim; a soft floor that catches the shadows
    scene.add(new T.HemisphereLight(0xdfe6ff, 0x2a2420, .55));
    const key = new T.DirectionalLight(0xfff1de, 1.55); key.position.set(-2.6, 4.2, 3.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -1, near: .5, far: 12 }); key.shadow.bias = -.0004; key.shadow.radius = 4; scene.add(key);
    const rim = new T.DirectionalLight(0x9fc7ff, .9); rim.position.set(3, 2.5, -3.5); scene.add(rim);
    const fill = new T.PointLight(0xffd7a8, .45, 12); fill.position.set(2.5, 1.2, 3); scene.add(fill);
    const floor = new T.Mesh(new T.CircleGeometry(6, 64), new T.ShadowMaterial({ opacity: .45 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    // fabric texture per pattern
    const texs = pats.map(p => { const t = new T.TextureLoader().load(p.src); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; });
    const REP = 1 / .42;   // one pattern repeat = 42 cm of cloth
    function fabric(tex, extra = {}) {
      const m = new T.MeshPhysicalMaterial(Object.assign({ map: tex, roughness: .72, sheen: new T.Color(.18, .18, .2), clearcoat: 0, side: T.DoubleSide }, extra));
      m.userData.rep = { value: REP };
      m.onBeforeCompile = sh => {
        sh.uniforms.uRep = m.userData.rep;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp; varying vec3 vTn;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTp = position; vTn = normal;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp; varying vec3 vTn; uniform float uRep;')
          .replace('#include <map_fragment>', `
            vec3 bw = pow(abs(normalize(vTn)), vec3(4.)); bw /= (bw.x + bw.y + bw.z);
            vec4 tx = mapTexelToLinear(texture2D(map, vTp.zy * uRep)) * bw.x + mapTexelToLinear(texture2D(map, vTp.xz * uRep)) * bw.y + mapTexelToLinear(texture2D(map, vTp.xy * uRep)) * bw.z;
            diffuseColor *= tx;`);
      };
      return m;
    }
    const body = new T.MeshPhysicalMaterial({ color: 0xefece6, roughness: .32, clearcoat: .6, clearcoatRoughness: .25 });
    const plinth = new T.MeshPhysicalMaterial({ color: 0x1c1a18, roughness: .35, clearcoat: .8, clearcoatRoughness: .2 });
    const button = new T.MeshPhysicalMaterial({ color: 0xf4efe6, roughness: .25, clearcoat: 1 });
    const pants = new T.MeshPhysicalMaterial({ color: 0x23242a, roughness: .85, sheen: new T.Color(.12, .12, .14), side: T.DoubleSide });

    const OUT = [/^(tshirt|pants)$/, /^(shirt|shirt_buttons|pants)$/, /^dress$/];
    const figs = [], groups = [];
    let cur = [0, 1, 2], ready = false;
    const loader = new T.GLTFLoader(); if (global.MeshoptDecoder) loader.setMeshoptDecoder(global.MeshoptDecoder);
    loader.load('models/mannequin.glb', g => {
      // bake every mesh into the mannequin's own space as plain floats (the file is quantised)
      g.scene.updateMatrixWorld(true);
      const parts = [];
      g.scene.traverse(o => {
        if (!o.isMesh) return;
        const name = (o.parent && o.parent.name) || o.name, src = o.geometry, n = src.attributes.position.count;
        const P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(o.matrixWorld);
        for (let i = 0; i < n; i++) {
          v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(o.matrixWorld); P.set([v.x, v.y, v.z], i * 3);
          v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(nm).normalize(); N.set([v.x, v.y, v.z], i * 3);
        }
        const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(N, 3));
        geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); geo.setIndex(src.index);
        parts.push({ name, geo });
      });
      // normalise: feet on the floor, 1.75 tall
      const box = new T.Box3(); parts.forEach(p => { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); });
      const h = box.max.y - box.min.y, s = 1.75 / h, c = box.getCenter(new T.Vector3());
      parts.forEach(p => { p.geo.translate(-c.x, -box.min.y, -c.z); p.geo.scale(s, s, s); p.geo.computeBoundingSphere(); });
      [-1, 0, 1].forEach((x, k) => {
        const grp = new T.Group(); grp.position.set(x * .78, 0, k === 1 ? -.15 : 0); grp.rotation.y = x * -.28;
        const fig = { grp, mats: [] };
        parts.forEach(p => {
          if (!/^mannequin/.test(p.name) && !OUT[k].test(p.name)) return;
          let mat;
          if (/^mannequin_body/.test(p.name)) mat = body; else if (/^mannequin_base/.test(p.name)) mat = plinth; else if (/button/.test(p.name)) mat = button; else if (/^pants/.test(p.name)) mat = pants;
          else { mat = fabric(texs[cur[k]], k === 2 ? { roughness: .5, sheen: new T.Color(.35, .33, .3) } : {}); fig.mats.push(mat); }
          const m = new T.Mesh(p.geo, mat); m.castShadow = true; m.receiveShadow = true; grp.add(m);
        });
        scene.add(grp); figs.push(fig); groups.push(grp);
      });
      ready = true; onReady && onReady();
    }, undefined, e => console.warn('mannequin', e));

    function setPattern(k, i) { cur[k] = i; if (figs[k]) figs[k].mats.forEach(m => { m.map = texs[i]; m.needsUpdate = true; }); }
    let W = 0, H = 0, spin = 0, spinT = 0, drag = null;
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, s: spinT }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); });
    canvas.addEventListener('pointermove', e => { if (drag) spinT = drag.s + (e.clientX - drag.x) / 160; });
    const up = () => { drag = null; canvas.classList.remove('drag'); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    function frame(p, t) {
      const dpr = Math.min(devicePixelRatio || 1, window.VC_DPR || 2), w = canvas.clientWidth, h = canvas.clientHeight;
      if (w !== W || h !== H) { W = w; H = h; R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
      if (!ready) return;
      if (!drag) spinT += .0025;
      spin += (spinT - spin) * .1;
      groups.forEach((g, k) => { g.rotation.y = (k - 1) * -.28 + spin + Math.sin(t * .4 + k) * .04; });
      // the camera glides in from a wide shot of all three to a closer three-quarter view
      const k = p, asp = W / H, dist = (asp < 1 ? 7.6 : 5.4) - k * .9;
      cam.position.set(Math.sin(-.25 + k * .5) * dist, 1.05 + k * .15, Math.cos(-.25 + k * .5) * dist); cam.lookAt(0, .9, 0);
      // the group sits right of centre so the copy on the left stays clear
      if (asp > 1.1) cam.setViewOffset(W, H, -W * .17, 0, W, H); else cam.clearViewOffset();
      R.render(scene, cam);
    }
    return { setPattern, frame, get ready() { return ready; } };
  }
  global.VisioMannequins = { create };
})(window);
