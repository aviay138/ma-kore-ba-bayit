/* חלל תלת־ממדי מואר — WebGL: תאורה דינמית, צללים, חומרים ומרקמים פרוצדורליים, מצלמה חלקה.
   אותו חוזה כמו createSpatialTour: setActive/update/snapshot, אותם כפתורים, מקשים וסמנים. */
export function createSpatial3DTour({THREE, canvas, shell, status, onRoom, onObject, onFailure, buttons}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  } catch (e) { return null; }
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 120);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  /* ---------- Procedural textures (no downloads) ---------- */
  function canvasTexture(size, draw, repeat = [1, 1]) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  const woodTex = canvasTexture(256, (g, s) => {
    g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const x = i * s / 4, y = j * s / 2 + (i % 2) * s / 4;
      g.fillStyle = `rgb(${188 + ((i * 7 + j * 13) % 22)},${188 + ((i * 5 + j * 11) % 20)},${188 + ((i * 3 + j * 17) % 18)})`;
      g.fillRect(x, y % s, s / 4 - 3, s / 4 - 3);
      g.strokeStyle = 'rgba(90,70,50,.55)'; g.lineWidth = 2;
      g.strokeRect(x + 1, y % s + 1, s / 4 - 4, s / 4 - 4);
      g.strokeStyle = 'rgba(120,95,65,.35)'; g.lineWidth = 1;
      for (let k = 0; k < 4; k++) { g.beginPath(); const gy = (y % s) + 8 + k * 13; g.moveTo(x + 5, gy); g.bezierCurveTo(x + 25, gy + 4, x + 40, gy - 4, x + 58, gy + 2); g.stroke(); }
    }
  }, [2.2, 1.4]);
  const plasterTex = canvasTexture(128, (g, s) => {
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${100 + Math.random() * 60 | 0},${95 + Math.random() * 55 | 0},${85 + Math.random() * 50 | 0},${.05 + Math.random() * .07})`; g.fillRect(Math.random() * s, Math.random() * s, 1.6, 1.6); }
  }, [2, 1]);
  const counterTex = canvasTexture(128, (g, s) => {
    g.fillStyle = '#e8e2d8'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${120 + Math.random() * 90 | 0},${110 + Math.random() * 80 | 0},${100 + Math.random() * 70 | 0},${.12 + Math.random() * .2})`; const r = .6 + Math.random() * 1.8; g.beginPath(); g.arc(Math.random() * s, Math.random() * s, r, 0, 7); g.fill(); }
  });
  const rugTex = canvasTexture(256, (g, s) => {
    g.fillStyle = '#b98d7d'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#8d5f52'; g.lineWidth = 10; g.strokeRect(14, 14, s - 28, s - 28);
    g.strokeStyle = '#e7cfa4'; g.lineWidth = 3; g.strokeRect(26, 26, s - 52, s - 52);
    g.fillStyle = '#8d5f52';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.save(); g.translate(48 + i * 52, 48 + j * 52); g.rotate(Math.PI / 4); g.fillRect(-9, -9, 18, 18); g.restore(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(60,35,28,${Math.random() * .08})`; g.fillRect(Math.random() * s, Math.random() * s, 1.4, 1.4); }
  });
  const tileTex = canvasTexture(128, (g, s) => {
    g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, s, s);
    const t = s / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      g.fillStyle = `rgb(${214 + ((i * 11 + j * 7) % 18)},${214 + ((i * 5 + j * 13) % 16)},${212 + ((i * 7 + j * 3) % 14)})`;
      g.fillRect(i * t + 1.5, j * t + 1.5, t - 3, t - 3);
    }
    g.strokeStyle = 'rgba(95,95,90,.6)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * t, 0); g.lineTo(i * t, s); g.stroke(); g.beginPath(); g.moveTo(0, i * t); g.lineTo(s, i * t); g.stroke(); }
  }, [2.6, 1.6]);
  const drumTex = canvasTexture(128, (g, s) => {
    g.fillStyle = '#3d4d4c'; g.fillRect(0, 0, s, s);
    for (let r = 0; r < 5; r++) for (let i = 0; i < 8 + r * 2; i++) {
      const a = i / (8 + r * 2) * Math.PI * 2 + r * .3, rad = 14 + r * 11;
      const x = s / 2 + Math.cos(a) * rad, y = s / 2 + Math.sin(a) * rad;
      g.fillStyle = r % 2 ? '#131d1d' : '#1a2626'; g.beginPath(); g.arc(x, y, 4.2, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,224,160,1)'; g.beginPath(); g.arc(x, y, 2.1, 0, 7); g.fill();
    }
  });

  /* ---------- Materials ---------- */
  const matCache = new Map();
  function mat(color, opt = {}) {
    const key = color + '|' + (opt.rough ?? .92) + '|' + (opt.metal ?? 0) + '|' + (opt.map?.uuid || '') + '|' + (opt.e || '') + (opt.side || '');
    if (matCache.has(key)) return matCache.get(key);
    const m = new THREE.MeshStandardMaterial({
      color, roughness: opt.rough ?? .92, metalness: opt.metal ?? 0,
      map: opt.map || null, emissive: opt.e || 0x000000, emissiveIntensity: opt.ei ?? 1,
      side: opt.side || THREE.FrontSide
    });
    matCache.set(key, m); return m;
  }

  /* ---------- Sky (window) materials swap with day/night ---------- */
  const skyMat = new THREE.MeshStandardMaterial({color: 0x9ec8e8, emissive: 0xbfe0f5, emissiveIntensity: .85, roughness: .4});

  /* ---------- Geometry helpers ---------- */
  const geoCache = new Map();
  function boxGeo(w, h, d) {
    const k = w + ',' + h + ',' + d;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d));
    return geoCache.get(k);
  }
  function box(parent, x, y, z, w, h, d, material, opt = {}) {
    const mesh = new THREE.Mesh(boxGeo(w, h, d), material);
    mesh.position.set(x + w / 2, y + h / 2, z + d / 2);
    mesh.castShadow = opt.cast !== false; mesh.receiveShadow = true;
    parent.add(mesh); return mesh;
  }

  const rooms = {
    kitchen:{label:'מטבח',x:4.4,y:3.05,z:0,wall:'#ffe2b8',floor:'#cfaf83'},
    bedroom:{label:'חדר שינה',x:0,y:3.05,z:0,wall:'#ebdbeb',floor:'#baa6bd'},
    living:{label:'סלון',x:-4.4,y:3.05,z:0,wall:'#eed6c9',floor:'#c99f87'},
    bath:{label:'חדר רחצה',x:4.4,y:0,z:0,wall:'#d5eee8',floor:'#9abdb6'},
    laundry:{label:'חדר כביסה',x:0,y:0,z:0,wall:'#e7ebd3',floor:'#bfcaac'},
    balcony:{label:'מרפסת',x:-4.4,y:0,z:0,wall:'#f3e4cb',floor:'#c5b99e'},
    entry:{label:'כניסה ומסדרון',x:-8.55,y:1.40,z:0,wall:'#efdbc6',floor:'#bba389'},
  };
  const spots = {};           // id -> {label, key, p:[x,y,z], group}
  const house = new THREE.Group(); scene.add(house);
  const skyPanes = [];
  let fridgePivot = null, fridgeGlow = null, fridgeBulb = null;
  let lampSpot = null, lampShadeMat = null, lampBulbMat = null;
  let washerDoorPivot = null, drumGroup = null, drumFaceMat = null;

  function buildRoom(key) {
    const R = rooms[key];
    const G = new THREE.Group(); G.position.set(R.x, R.y, R.z); house.add(G);
    const b = (x, y, z, w, h, d, m, o) => box(G, x, y, z, w, h, d, m, o);
    const grp = id => { if (!spots[id]) spots[id] = {label: '', key, p: null, group: null}; const g = new THREE.Group(); G.add(g); if (!spots[id].group) spots[id].group = g; return g; };
    const pin = (id, label, x, y, z) => { spots[id] = {label, key, p: [R.x + x, R.y + y, R.z + z], group: spots[id] && spots[id].group || null}; };
    const floorM = mat(R.floor, {map: (key === 'bath' || key === 'laundry' || key === 'balcony') ? tileTex : woodTex, rough: .78});
    const wallM = mat(R.wall, {map: plasterTex, rough: .96});
    const wallM2 = mat(new THREE.Color(R.wall).multiplyScalar(.9).getStyle(), {map: plasterTex, rough: .96});
    const wallM3 = mat(new THREE.Color(R.wall).multiplyScalar(.84).getStyle(), {map: plasterTex, rough: .96});

    b(-2.12, -.15, -1.30, 4.24, .16, 2.58, floorM);                 // floor slab
    b(-2.12, 0, -1.31, 4.24, 2.55, .13, wallM);                    // back wall
    b(-2.12, 0, -1.17, .13, 2.55, 2.42, wallM2);                   // left wall
    b(1.99, 0, -1.17, .13, 2.55, 2.42, wallM3);                    // right wall
    b(-2.12, -.095, 1.10, 4.24, .1, .13, mat(new THREE.Color(R.floor).multiplyScalar(.78).getStyle()));  // front apron
    // baseboards
    b(-2.10, 0, -1.185, 4.2, .09, .03, mat('#f4ead9', {rough: .8}));
    b(-2.005, 0, -1.15, .03, .09, 2.3, mat('#f4ead9', {rough: .8}));
    b(1.975, 0, -1.15, .03, .09, 2.3, mat('#f4ead9', {rough: .8}));

    const win = (x, y, w = .96, h = .69) => {
      b(x, y, -1.16, w, h, .04, mat('#fcf5e7', {rough: .7}));
      const pane = box(G, x + .07, y + .06, -1.10, w - .14, h - .12, .018, skyMat, {cast: false});
      skyPanes.push(pane);
      b(x + w / 2 - .025, y + .05, -1.07, .05, h - .10, .023, mat('#eee6d7'));
      b(x + .05, y + h / 2, -1.07, w - .10, .05, .02, mat('#eee6d7'));
      b(x - .05, y - .04, -1.14, w + .10, .05, .17, mat('#f8e9d5'));
    };
    const plant = (x, y, z) => {
      b(x, y, z, .30, .28, .28, mat('#cf866e'));
      b(x + .09, y + .26, z + .11, .09, .43, .08, mat('#7d9e75'));
      b(x - .04, y + .48, z + .05, .21, .12, .17, mat('#88aa7d'));
      b(x + .18, y + .58, z + .1, .19, .11, .17, mat('#73946a'));
    };
    const appliance = (x, z, body, door) => {
      b(x, 0, z, .82, .90, .77, mat(body, {rough: .45, metal: .12}));
      b(x + .16, .19, z + .77, .50, .46, .029, mat(door, {rough: .35, metal: .2}));
      b(x + .13, .76, z + .78, .55, .047, .025, mat('#5b716f', {rough: .4, metal: .3}));
    };

    if (key === 'kitchen') {
      win(-1.50, 1.35, 1.13, .77);
      const counter = grp('kitchen-tap');
      box(counter, -1.68, 0, -.45, 2.37, .73, .75, mat('#88a38b'));
      box(counter, -1.76, .73, -.48, 2.52, .12, .85, mat('#9d7867', {map: counterTex, rough: .5}));
      box(counter, -1.59, .12, .32, .95, .60, .027, mat('#5e6d63'));
      box(counter, -1.46, .23, .35, .69, .36, .028, mat('#738480'));
      const stove = grp('gas-stove');
      for (let i = 0; i < 3; i++) box(stove, -1.5 + i * .22, .86, -.18, .16, .027, .17, mat('#56605c', {metal: .35, rough: .5}));
      box(counter, -.08, .85, -.24, .52, .025, .45, mat('#a8c6c8', {metal: .55, rough: .35}));
      box(counter, .10, .87, -.26, .07, .24, .07, mat('#6b9293', {metal: .6, rough: .3}));
      box(counter, .15, 1.04, -.14, .18, .06, .07, mat('#6b9293', {metal: .6, rough: .3}));
      const fr = grp('fridge');
      // body frame: sides, top, back, bottom (cavity stays visible when the door swings open)
      box(fr, .88, 0, -.58, .06, 1.84, .88, mat('#b9d6d4', {rough: .38, metal: .25}));
      box(fr, 1.82, 0, -.58, .06, 1.84, .88, mat('#b9d6d4', {rough: .38, metal: .25}));
      box(fr, .88, 1.78, -.58, 1.0, .06, .88, mat('#b9d6d4', {rough: .38, metal: .25}));
      box(fr, .88, 0, -.58, 1.0, .05, .88, mat('#b9d6d4', {rough: .38, metal: .25}));
      box(fr, .88, 0, -.58, 1.0, 1.84, .06, mat('#e3f4f2', {rough: .6, e: 0x9fc8c4, ei: .06}));
      for (let y = .41; y < 1.55; y += .35) box(fr, .97, y, -.50, .82, .038, .78, mat('#cfe8e6', {rough: .3}));
      box(fr, 1.03, .48, -.30, .18, .14, .2, mat('#f4b883'));
      box(fr, 1.25, .84, -.28, .15, .23, .17, mat('#96a77e'));
      box(fr, 1.00, 1.17, -.26, .15, .20, .16, mat('#e3ab7b'));
      fridgeBulb = box(fr, .95, 1.62, -.45, .73, .04, .05, mat('#fff1ba', {e: 0xfff1ba, ei: 0}));
      fridgePivot = new THREE.Group(); fridgePivot.position.set(.90, 0, .32); fr.add(fridgePivot);
      const door = box(fridgePivot, 0, .01, -.11, .98, 1.82, .10, mat('#d5dfd0', {rough: .32, metal: .3}));
      box(fridgePivot, .04, 1.18, .00, .90, .042, .015, mat('#8ba5a0', {metal: .4, rough: .4}));
      box(fridgePivot, .74, .77, -.13, .08, .29, .055, mat('#718981', {metal: .5, rough: .35}));
      door.name = 'fridge-door';
      fridgeGlow = new THREE.PointLight(0xdff2ff, 0, 3.2, 2);
      fridgeGlow.position.set(R.x + 1.38, R.y + 1.30, -.1); scene.add(fridgeGlow);
      pin('fridge', 'מקרר', 1.71, 2.00, .61);
      pin('gas-stove', 'כיריים', -1.25, 1.02, .55);
      pin('kitchen-tap', 'ברז מטבח', .12, 1.17, .55);
    }
    if (key === 'bedroom') {
      win(-1.50, 1.36);
      const bed = grp('bed');
      box(bed, -1.40, 0, -.34, 1.75, .24, 1.25, mat('#997365'));
      box(bed, -1.43, .13, -.44, 1.84, .74, .18, mat('#a98879'));
      box(bed, -1.36, .24, -.30, 1.67, .27, 1.14, mat('#fff2e3', {rough: .98}));
      box(bed, -1.37, .51, .31, 1.66, .052, .55, mat('#b49ac0', {rough: .98}));
      box(bed, -1.26, .51, -.21, .58, .16, .25, mat('#fbf5e9', {rough: .98}));
      const lamp = grp('light');
      box(lamp, .86, 0, -.42, .69, .62, .70, mat('#a9896e'));
      box(lamp, 1.14, .63, -.18, .08, .37, .08, mat('#99846d', {metal: .45, rough: .4}));
      lampShadeMat = new THREE.MeshStandardMaterial({color: 0xf2bb76, roughness: .85, emissive: 0xffd98a, emissiveIntensity: 0});
      box(lamp, 1.02, 1.00, -.29, .33, .27, .33, lampShadeMat);
      lampBulbMat = new THREE.MeshStandardMaterial({color: 0xfff6dd, emissive: 0xffedb8, emissiveIntensity: 0, roughness: .4});
      box(lamp, 1.145, .96, -.17, .08, .05, .08, lampBulbMat);
      lampSpot = new THREE.SpotLight(0xffdf9e, 0, 6.5, .72, .62, 1.7);
      lampSpot.position.set(R.x + 1.185, R.y + 1.06, -.12);
      lampSpot.target.position.set(R.x + .55, R.y + .5, .3);
      lampSpot.castShadow = true; lampSpot.shadow.mapSize.set(512, 512); lampSpot.shadow.bias = -.002;
      scene.add(lampSpot); scene.add(lampSpot.target);
      pin('bed', 'מזרן ומיטה', -.82, .77, .91);
      pin('light', 'מנורת קריאה', 1.18, 1.38, .37);
    }
    if (key === 'living') {
      win(-1.55, 1.46);
      const rug = box(G, -1.35, .005, -.15, 2.1, .025, 1.15, mat('#b98d7d', {map: rugTex, rough: .99}), {cast: false});
      rug.receiveShadow = true;
      const sofaG = grp('sofa-outlet');
      box(sofaG, -1.60, 0, -.38, 2.13, .37, 1.0, mat('#93a988', {rough: .97}));
      box(sofaG, -1.56, .37, -.40, 2.07, .60, .26, mat('#b2be9f', {rough: .97}));
      box(sofaG, -1.59, .37, -.11, 1.98, .17, .63, mat('#a8b495', {rough: .97}));
      box(sofaG, -1.59, .39, -.23, .27, .30, .75, mat('#9dac8c', {rough: .97}));
      box(sofaG, .27, .39, -.23, .27, .30, .75, mat('#9dac8c', {rough: .97}));
      box(sofaG, -1.79, .15, .44, .16, .15, .03, mat('#ebd9bb'));
      const wifiG = grp('wifi');
      box(wifiG, .9, 0, -.25, .65, .61, .70, mat('#ad8b77'));
      box(wifiG, .99, .63, -.10, .43, .13, .25, mat('#647b77', {rough: .5}));
      box(wifiG, 1.34, .71, -.02, .045, .045, .045, mat('#8be09a', {e: 0x63d17c, ei: 1.6}));
      const acG = grp('ac');
      box(acG, .60, 1.64, -1.15, 1.25, .33, .26, mat('#e4eee8', {rough: .5}));
      box(acG, .68, 1.68, -.89, 1.04, .05, .02, mat('#8ba5a3'));
      pin('ac', 'מזגן', 1.25, 1.94, -.48);
      pin('wifi', 'נתב Wi-Fi', 1.19, .91, .55);
      pin('sofa-outlet', 'שקע ליד הספה', -1.70, .38, .86);
    }
    if (key === 'bath') {
      win(-1.51, 1.50, 1.08, .66);
      const wc = grp('toilet');
      box(wc, -1.40, 0, -.21, .66, .55, .71, mat('#f1f5ef', {rough: .35}));
      box(wc, -1.50, .48, .14, .84, .16, .72, mat('#eef0e5', {rough: .35}));
      box(wc, -1.28, .64, .26, .47, .022, .42, mat('#a5c7bf', {rough: .3}));
      box(wc, -1.43, 0, -.51, .71, .74, .26, mat('#f8f4ed', {rough: .35}));
      const sinkG = grp('sink');
      box(sinkG, .68, 0, -.40, .92, .69, .80, mat('#8aa5a1'));
      box(sinkG, .57, .69, -.50, 1.14, .13, .94, mat('#ecf0e7', {rough: .3}));
      box(sinkG, .87, .82, -.24, .48, .018, .36, mat('#b3ceca', {metal: .5, rough: .25}));
      const moldG = grp('window-mold');
      box(moldG, .66, 1.09, -1.14, .92, .73, .04, mat('#6d9698'));
      box(moldG, .76, 1.16, -1.08, .70, .58, .02, mat('#c6e8e7', {rough: .2}));
      pin('toilet', 'ניאגרה', -.98, .97, .67);
      pin('sink', 'כיור', 1.17, 1.01, .64);
      pin('window-mold', 'חלון עם אדים', -.98, 1.79, -.62);
    }
    if (key === 'laundry') {
      win(-1.46, 1.42);
      const washer = grp('washing-machine');
      box(washer, -1.16, 0, -.32, .82, .90, .77, mat('#e8eee2', {rough: .4, metal: .15}));
      box(washer, -1.03, .76, -.30, .55, .047, .025, mat('#5b716f', {metal: .3, rough: .4}));
      washerDoorPivot = new THREE.Group(); washerDoorPivot.position.set(-1.13, .42, .465); washer.add(washerDoorPivot);
      const wdoor = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, .05, 28), mat('#7eaaa9', {rough: .3, metal: .35}));
      wdoor.rotation.x = Math.PI / 2; wdoor.position.set(.27, 0, .02); wdoor.castShadow = true; washerDoorPivot.add(wdoor);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.20, .028, 10, 28), mat('#cfd8d6', {metal: .55, rough: .3}));
      ring.position.set(.27, 0, .048); washerDoorPivot.add(ring);
      const recess = new THREE.Mesh(new THREE.TorusGeometry(.215, .026, 10, 28), mat('#263332', {metal: .3, rough: .6}));
      recess.position.set(-.75, .42, .46); washer.add(recess);
      drumGroup = new THREE.Group(); drumGroup.position.set(-.75, .42, .47); washer.add(drumGroup);
      drumFaceMat = new THREE.MeshStandardMaterial({color: 0xffffff, map: drumTex, roughness: .5, metalness: .3, emissive: 0xffd78b, emissiveIntensity: 0, emissiveMap: drumTex});
      const drumBack = new THREE.Mesh(new THREE.CylinderGeometry(.215, .215, .03, 28), drumFaceMat);
      drumBack.rotation.x = Math.PI / 2; drumBack.position.set(0, 0, -.10); drumGroup.add(drumBack);
      const drumWall = new THREE.Mesh(new THREE.CylinderGeometry(.215, .215, .12, 28, 1, true), mat('#54706e', {metal: .4, rough: .45, side: THREE.DoubleSide}));
      drumWall.rotation.x = Math.PI / 2; drumWall.position.set(0, 0, -.05); drumGroup.add(drumWall);
      const dryer = grp('clothes-dryer');
      box(dryer, .22, 0, -.30, .82, .90, .77, mat('#e7dac6', {rough: .4, metal: .15}));
      box(dryer, .38, .19, .47, .50, .46, .029, mat('#91b9b2', {rough: .35, metal: .2}));
      box(dryer, .35, .76, .48, .55, .047, .025, mat('#5b716f', {metal: .3, rough: .4}));
      box(G, -.46, 0, .69, .65, .32, .39, mat('#bc9277'));
      box(G, -.41, .27, .68, .55, .05, .35, mat('#d0ad88'));
      pin('washing-machine', 'מכונת כביסה', -.78, .97, .60);
      pin('clothes-dryer', 'מייבש כביסה', .62, .97, .61);
    }
    if (key === 'balcony') {
      win(-1.48, 1.40, 1.16, .75);
      plant(.97, 0, .13); plant(1.38, 0, .48); plant(-.40, 0, .64);
      const heater = grp('water-heater');
      box(heater, -1.44, .97, -1.04, 1.02, .40, .42, mat('#dde6df', {rough: .5}));
      box(heater, -1.52, 0, -.98, .091, .95, .07, mat('#a1a595'));
      box(heater, -.49, .04, -.98, .07, .94, .07, mat('#a1a595'));
      b(-1.96, .36, .98, 3.91, .06, .10, mat('#b28a77'));
      for (let x = -1.88; x < 2; x += .45) b(x, 0, 1.01, .05, .38, .06, mat('#ae8b78'));
      pin('water-heater', 'דוד שמש', -.90, 1.22, -.29);
    }
    if (key === 'entry') {
      b(-.56, 0, -1.10, 1.14, 2.08, .15, mat('#b99378'));
      b(-.52, .05, -.94, 1.06, 1.98, .07, mat('#c6a88f'));
      b(.32, .85, -.85, .12, .07, .10, mat('#efcc9a', {e: 0xefcc9a, ei: .25}));
      const panel = grp('electrical-panel');
      box(panel, -1.66, 1.39, -1.12, .68, .44, .16, mat('#adc2bd', {rough: .55}));
      const meter = grp('electric-meter');
      box(meter, 1.04, 1.41, -1.12, .66, .46, .17, mat('#e1e6d9', {rough: .55}));
      box(meter, 1.18, 1.63, -.94, .37, .10, .026, mat('#668c89'));
      const gasG = grp('gas-entry');
      box(gasG, -1.50, .29, -1.12, .59, .46, .19, mat('#c6a978'));
      const com = grp('intercom');
      box(com, 1.18, .48, -1.12, .42, .43, .16, mat('#acc1b8'));
      pin('electrical-panel', 'לוח חשמל', -1.33, 1.67, -.64);
      pin('electric-meter', 'מונה חשמל', 1.38, 1.70, -.64);
      pin('gas-entry', 'מבואת גז', -1.21, .56, -.61);
      pin('intercom', 'אינטרקום', 1.40, .72, -.61);
    }
    return G;
  }
  const roomGroups = {};
  for (const key of Object.keys(rooms)) roomGroups[key] = buildRoom(key);

  // dollhouse base that catches the sun shadow
  const base = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.3, .3, 48), mat('#a08a73', {rough: .95}));
  base.position.set(-1.85, -.31, -.05); base.receiveShadow = true; base.castShadow = false; scene.add(base);

  /* ---------- Selection ring ---------- */
  const ringMat = new THREE.MeshBasicMaterial({color: 0xffd16a, transparent: true, opacity: .95, side: THREE.DoubleSide});
  const pickRing = new THREE.Mesh(new THREE.RingGeometry(.30, .40, 40), ringMat);
  pickRing.rotation.x = -Math.PI / 2; pickRing.visible = false; scene.add(pickRing);

  /* ---------- Lights and atmosphere ---------- */
  const hemi = new THREE.HemisphereLight(0xbcd8ff, 0x8a6f55, .55); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  sun.position.set(8, 16, 12); sun.castShadow = true;
  const lowPower = Math.min(screen.width, screen.height) < 500 || (navigator.hardwareConcurrency || 8) <= 4;
  sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
  Object.assign(sun.shadow.camera, {left: -13, right: 13, top: 12, bottom: -10, near: 3, far: 42});
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  scene.add(sun); scene.add(sun.target); sun.target.position.set(-1.85, 1.4, -.05);
  const roomLights = Object.values(rooms).map(R => {
    const l = new THREE.PointLight(0xffd9a0, 0, 8.5, 2);
    l.position.set(R.x, R.y + 2.25, .1); scene.add(l); return l;
  });
  scene.fog = new THREE.Fog(0xe6d5be, 26, 64);
  scene.background = new THREE.Color(0xe6d5be);

  const profiles = {
    day:   {sun: 2.6, sunC: 0xfff0d8, hemi: .72, hemiSky: 0xbcd8ff, room: 1.5, bg: 0xe6d5be, fogNear: 26, fogFar: 64, sky: 0xbfe0f5, skyE: .85, expo: 1.12},
    night: {sun: .22, sunC: 0xa9c3e8, hemi: .14, hemiSky: 0x33475e, room: 5.5, bg: 0x151c26, fogNear: 22, fogFar: 56, sky: 0x2c3e55, skyE: .5, expo: .98},
  };
  let night = shell?.dataset.night === 'true';
  const cur = {sun: 0, hemi: 0, room: 0, skyE: 0, expo: 1.06, sunC: new THREE.Color(), hemiSky: new THREE.Color(), bg: new THREE.Color(), sky: new THREE.Color()};
  function applyProfile(p, t) {
    cur.sun += (p.sun - cur.sun) * t; cur.hemi += (p.hemi - cur.hemi) * t;
    cur.room += (p.room - cur.room) * t; cur.skyE += (p.skyE - cur.skyE) * t; cur.expo += (p.expo - cur.expo) * t;
    cur.sunC.lerp(new THREE.Color(p.sunC), t); cur.hemiSky.lerp(new THREE.Color(p.hemiSky), t);
    cur.bg.lerp(new THREE.Color(p.bg), t); cur.sky.lerp(new THREE.Color(p.sky), t);
    sun.intensity = cur.sun; sun.color.copy(cur.sunC);
    hemi.intensity = cur.hemi; hemi.color.copy(cur.hemiSky);
    for (const l of roomLights) l.intensity = cur.room;
    skyMat.emissive.copy(cur.sky); skyMat.emissiveIntensity = cur.skyE;
    scene.fog.color.copy(cur.bg); scene.background.copy(cur.bg);
    renderer.toneMappingExposure = cur.expo;
  }
  applyProfile(profiles[night ? 'night' : 'day'], 1);

  /* ---------- Camera orbit with eased transitions ---------- */
  let yaw = -.42, pitch = .26, focus = V3(-1.85, 2.70, -.05), dist = 20.1;
  let room = 'all', object = '', fridgeT = 0, exhibit = '', active = false, failure = false;
  let found = new Set(), learned = new Set();
  let width = 0, height = 0;
  const tween = {t: 1, dur: .7, from: null, to: null};
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  function camTarget(r) {
    if (r === 'all') return {focus: V3(-1.85, 2.70, -.05), dist: 20.1};
    const zoom = clamp((width || 540) / 540, .72, 1); // tighter framing on small canvases so objects stay readable
    return {focus: V3(rooms[r].x, rooms[r].y + 1.16, 0), dist: 8.0 * zoom};
  }
  function placeCamera() {
    const elev = pitch + .38; // orbit control keeps the flat model's pitch values; the rendered elevation reads as a dollhouse view
    const cp = Math.cos(elev), sp = Math.sin(elev), sa = Math.sin(-yaw), ca = Math.cos(-yaw);
    camera.position.set(focus.x + dist * cp * sa, focus.y + dist * sp, focus.z + dist * cp * ca);
    camera.lookAt(focus);
  }
  function camTargetKey(crop, door, detail) {
    if (detail === 'washing-machine') return {focus: V3(-.75, .52, .62), dist: 2.7, key: 'ex-wm'};
    if (detail === 'light') return {focus: V3(1.0, 3.98, .18), dist: 3.1, key: 'ex-light'};
    if (door && crop === 'kitchen') return {focus: V3(5.78, 4.02, .38), dist: 3.4, key: 'ex-fridge'};
    return {...camTarget(crop), key: 'view-' + crop};
  }
  let camKey = 'view-all';
  function startTween() {
    const tgt = camTargetKey(room, fridgeT, exhibit);
    camKey = tgt.key;
    if (reduced()) { focus.copy(tgt.focus); dist = tgt.dist; tween.t = 1; return; }
    tween.from = {focus: focus.clone(), dist}; tween.to = tgt; tween.t = 0;
  }
  function updateTween(dt) {
    if (tween.t >= 1) return false;
    tween.t = Math.min(1, tween.t + dt / tween.dur);
    const k = ease(tween.t);
    focus.lerpVectors(tween.from.focus, tween.to.focus, k);
    dist = tween.from.dist + (tween.to.dist - tween.from.dist) * k;
    return true;
  }

  /* ---------- Marker overlay (2D canvas above the WebGL canvas) ---------- */
  const overlay = document.createElement('canvas');
  overlay.style.cssText = 'position:absolute;left:0;top:0;touch-action:pan-y;cursor:grab;outline-offset:-5px;border-radius:inherit';
  overlay.tabIndex = 0;
  overlay.setAttribute('aria-label', canvas.getAttribute('aria-label') || 'הדגם התלת־ממדי של הדירה');
  canvas.setAttribute('aria-hidden', 'true'); canvas.removeAttribute('tabindex');
  canvas.parentElement.style.position = 'relative';
  const vignette = document.createElement('div');
  vignette.setAttribute('aria-hidden', 'true');
  vignette.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;border-radius:inherit;background:radial-gradient(ellipse 118% 105% at 50% 42%,transparent 62%,rgba(43,31,22,.22))';
  canvas.insertAdjacentElement('afterend', vignette);
  vignette.insertAdjacentElement('afterend', overlay);
  const octx = overlay.getContext('2d');
  let targetHits = [];

  function project(p) {
    const v = V3(p[0], p[1], p[2]).project(camera);
    return [(v.x * .5 + .5) * width, (-v.y * .5 + .5) * height, v.z];
  }
  function drawMarkers() {
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.clearRect(0, 0, width, height);
    targetHits = [];
    const world = room === 'all';
    const marker = (anchorX, anchorY, label, id, isRoom, dep) => {
      if (dep > 1) return;
      const chosen = object === id, complete = learned.has(id), seen = found.has(id);
      const r = chosen ? 14 : 12;
      octx.font = '700 10px Rubik, system-ui';
      const w = isRoom ? Math.max(44, octx.measureText(label).width + 14) : 44, h = 44;
      const legal = (x, y) => x >= w / 2 + 3 && x <= width - w / 2 - 3 && y >= h / 2 + 3 && y <= height - h / 2 - 3 && targetHits.every(q => Math.abs(q.x - x) >= (q.w + w) / 2 + 3 || Math.abs(q.y - y) >= (q.h + h) / 2 + 3);
      let x = clamp(anchorX, w / 2 + 3, width - w / 2 - 3), y = clamp(anchorY, h / 2 + 3, height - h / 2 - 3);
      if (!legal(x, y)) {
        let best = null;
        for (let yy = h / 2 + 3; yy < height - h / 2 - 2; yy += 5) for (let xx = w / 2 + 3; xx < width - w / 2 - 2; xx += 5) {
          const d = (xx - anchorX) ** 2 + (yy - anchorY) ** 2;
          if (legal(xx, yy) && (!best || d < best.d)) best = {x: xx, y: yy, d};
        }
        if (best) { x = best.x; y = best.y; } else return;
      }
      if (Math.hypot(x - anchorX, y - anchorY) > 7) { octx.strokeStyle = '#55473b'; octx.lineWidth = 1; octx.beginPath(); octx.moveTo(anchorX, anchorY); octx.lineTo(x, y); octx.stroke(); }
      if (isRoom) {
        octx.fillStyle = '#fff8e9'; octx.strokeStyle = '#806a54'; octx.lineWidth = 1;
        octx.beginPath(); if (typeof octx.roundRect === 'function') octx.roundRect(x - w / 2, y - 12, w, 24, 7); else octx.rect(x - w / 2, y - 12, w, 24);
        octx.fill(); octx.stroke(); octx.fillStyle = '#2c271e'; octx.textAlign = 'center'; octx.textBaseline = 'middle'; octx.fillText(label, x, y);
      } else {
        octx.fillStyle = complete ? '#34546a' : seen ? '#285e4f' : '#262626';
        octx.strokeStyle = chosen ? '#ffd16a' : '#fdf5e4'; octx.lineWidth = chosen ? 3 : 2;
        octx.beginPath(); octx.arc(x, y, r, 0, Math.PI * 2); octx.fill(); octx.stroke();
        octx.fillStyle = '#fffaef'; octx.font = '700 16px system-ui'; octx.textAlign = 'center'; octx.textBaseline = 'middle';
        octx.fillText(complete ? '✓' : seen ? '◇' : '+', x, y + .2);
      }
      targetHits.push({id, isRoom, x, y, w, h, dep});
    };
    const list = world
      ? Object.keys(rooms).map(k => { const r = rooms[k]; return {id: k, p: [r.x, r.y + 2.33, 1.14], label: k === 'entry' ? 'כניסה' : k === 'bath' ? 'רחצה' : r.label}; })
      : Object.entries(spots).filter(([, P]) => P.key === room).map(([id, P]) => ({id, p: P.p, label: P.label}));
    list.map(m => ({...m, s: project(m.p)})).sort((a, b) => b.s[2] - a.s[2]).forEach(m => marker(m.s[0], m.s[1], m.label, m.id, world, m.s[2]));
  }

  /* ---------- Render loop (on demand + during animation) ---------- */
  let raf = 0, lastT = 0, settling = false;
  function frame(t) {
    raf = 0;
    const dt = Math.min(.25, (t - lastT) / 1000 || .016); lastT = t;
    let more = updateTween(dt);
    settling = more;
    // exhibit animation
    const doorTarget = fridgeT ? -2.05 : 0;
    if (Math.abs(fridgePivot.rotation.y - doorTarget) > .002) {
      const k = reduced() ? 1 : Math.min(1, dt * 7);
      fridgePivot.rotation.y += (doorTarget - fridgePivot.rotation.y) * k;
      fridgeGlow.intensity = reduced() ? (fridgeT ? 7 : 0) : fridgeT ? Math.min(7, fridgeGlow.intensity + dt * 26) : Math.max(0, fridgeGlow.intensity - dt * 30);
      fridgeBulb.material.emissiveIntensity = fridgeT ? Math.min(1.4, fridgeGlow.intensity / 5) : 0;
      more = true; settling = true;
    }
    const lampOn = exhibit === 'light';
    if (lampSpot) {
      const tgt = lampOn ? 30 : 0;
      if (Math.abs(lampSpot.intensity - tgt) > .05) {
        lampSpot.intensity += (tgt - lampSpot.intensity) * (reduced() ? 1 : Math.min(1, dt * 6));
        lampShadeMat.emissiveIntensity = lampSpot.intensity / 18;
        lampBulbMat.emissiveIntensity = lampSpot.intensity / 8;
        more = true; settling = true;
      }
    }
    const washOn = exhibit === 'washing-machine';
    if (washerDoorPivot) {
      const wt = washOn ? -2.15 : 0;
      if (Math.abs(washerDoorPivot.rotation.y - wt) > .002) { washerDoorPivot.rotation.y += (wt - washerDoorPivot.rotation.y) * (reduced() ? 1 : Math.min(1, dt * 7)); more = true; settling = true; }
      const eTarget = washOn ? 2.3 : 0;
      if (Math.abs(drumFaceMat.emissiveIntensity - eTarget) > .01) { drumFaceMat.emissiveIntensity += (eTarget - drumFaceMat.emissiveIntensity) * (reduced() ? 1 : Math.min(1, dt * 6)); more = true; settling = true; }
      if (washOn && !reduced()) { drumGroup.rotation.z += dt * 1.1; more = true; }
    }
    // day/night transition
    const p = profiles[night ? 'night' : 'day'];
    const drift = Math.abs(cur.sun - p.sun) + Math.abs(cur.room - p.room) + Math.abs(cur.bg.getHex() - p.bg) / 1e7;
    if (drift > .01) {
      applyProfile(p, reduced() ? 1 : Math.min(1, dt * 2.4));
      if (Math.abs(cur.sun - p.sun) + Math.abs(cur.room - p.room) < .03 && cur.bg.getHex() === p.bg) applyProfile(p, 1); else { more = true; settling = true; }
    }
    placeCamera();
    renderer.render(scene, camera);
    drawMarkers();
    if (more && active && !failure) raf = requestAnimationFrame(frame);
  }
  function queue() { if (active && !failure && !raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); } }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width; height = bounds.height;
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr); renderer.setSize(width, height, false);
    camera.aspect = width / height; camera.updateProjectionMatrix();
    if (room !== 'all' && tween.t >= 1) dist = camTargetKey(room, fridgeT, exhibit).dist;
    const w = Math.round(width * dpr), h = Math.round(height * dpr);
    if (overlay.width !== w) overlay.width = w;
    if (overlay.height !== h) overlay.height = h;
    overlay.style.width = width + 'px'; overlay.style.height = height + 'px';
    vignette.style.width = width + 'px'; vignette.style.height = height + 'px';
    queue();
  }

  function fail() {
    if (failure) return;
    failure = true; active = false;
    if (raf) cancelAnimationFrame(raf); raf = 0;
    overlay.remove(); vignette.remove();
    onFailure();
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail(); });

  /* ---------- Camera controls (same contract as the flat model) ---------- */
  function aim(dx = 0, dy = 0, reset = false) {
    const wasYaw = yaw, wasPitch = pitch;
    if (reset) { yaw = -.42; pitch = .26; } else { yaw = clamp(yaw + dx, -.69, .69); pitch = clamp(pitch + dy, .08, .65); }
    if (wasYaw === yaw && wasPitch === pitch) {
      const limit = 'הגעתם לקצה הטווח של המצלמה.'; if (status.textContent !== limit) status.textContent = limit; return;
    }
    const direction = yaw < -.10 ? 'משמאל' : yaw > .10 ? 'מימין' : 'מהחזית';
    status.textContent = reset ? 'המבט חזר לנקודת ההתחלה.' : `מבט ${direction}, גובה ${Math.round(pitch * 180 / Math.PI)} מעלות.`;
    queue();
  }
  buttons.forEach(b => b.addEventListener('click', () => { const d = b.dataset.spatialMove; if (d === 'left') aim(-.19); if (d === 'right') aim(.19); if (d === 'up') aim(0, .14); if (d === 'down') aim(0, -.14); if (d === 'reset') aim(0, 0, true); }));
  overlay.addEventListener('keydown', e => { const d = {ArrowLeft: [-.13, 0], ArrowRight: [.13, 0], ArrowUp: [0, .11], ArrowDown: [0, -.11], Home: [0, 0, true]}[e.key]; if (d) { e.preventDefault(); aim(...d); } });

  let pointer = null, suppressPick = false;
  overlay.addEventListener('pointerdown', e => { if (e.button !== 0) return; suppressPick = false; pointer = {id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch, moved: false}; });
  overlay.addEventListener('pointermove', e => {
    if (!pointer || e.pointerId !== pointer.id) return;
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    if (!pointer.moved && Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
    if (!pointer.moved && e.pointerType === 'touch' && Math.abs(dx) < Math.abs(dy)) { pointer.vertical = true; return; }
    if (pointer.vertical) return;
    if (!pointer.moved) { pointer.moved = true; try { overlay.setPointerCapture(e.pointerId); } catch {} }
    yaw = clamp(pointer.yaw + dx / 220, -.69, .69);
    if (e.pointerType === 'mouse') pitch = clamp(pointer.pitch + dy / 230, .08, .65);
    queue();
  });
  overlay.addEventListener('pointercancel', () => { pointer = null; suppressPick = true; });
  overlay.addEventListener('pointerleave', () => { if (pointer && !pointer.moved) pointer = null; });
  overlay.addEventListener('pointerup', e => {
    if (!pointer || e.pointerId !== pointer.id) return;
    suppressPick = pointer.moved || pointer.vertical || Math.abs(e.clientX - pointer.x) > 8 || Math.abs(e.clientY - pointer.y) > 8;
    pointer = null;
  });
  const raycaster = new THREE.Raycaster();
  overlay.addEventListener('click', e => {
    const rect = overlay.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    const hits = targetHits.filter(h => Math.abs(x - h.x) <= h.w / 2 && Math.abs(y - h.y) <= Math.max(22, h.h / 2));
    if (suppressPick || !active) return;
    hits.sort((i, j) => { const a = Math.hypot(x - i.x, y - i.y), b = Math.hypot(x - j.x, y - j.y); return Math.abs(a - b) < 4 ? j.dep - i.dep : a - b; });
    const nearest = hits[0];
    if (nearest?.isRoom) { onRoom(nearest.id); return; }
    if (nearest) { onObject(nearest.id); return; }
    // tap the geometry itself: raycast into the scene
    raycaster.setFromCamera({x: (x / width) * 2 - 1, y: -(y / height) * 2 + 1}, camera);
    const groups = Object.entries(spots).filter(([, P]) => room === 'all' || P.key === room).map(([id, P]) => [id, P.group]).filter(([, g]) => g);
    const meshes = groups.flatMap(([id, g]) => g.children.map(c => (c.userData.spot = id, c)));
    const hit = raycaster.intersectObjects(meshes, true)[0];
    if (hit) {
      let o = hit.object;
      while (o && !o.userData.spot) o = o.parent;
      if (o) { onObject(o.userData.spot); return; }
    }
    if (room === 'all') {
      const floors = Object.entries(rooms).map(([k, R]) => { const m = new THREE.Mesh(boxGeo(4.24, .16, 2.58)); m.position.set(R.x, R.y - .07, R.z); m.userData.room = k; return m; });
      const fh = raycaster.intersectObjects(floors, false)[0];
      if (fh) onRoom(fh.object.userData.room);
    }
  });
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(canvas); else window.addEventListener('resize', resize);

  const nightObserver = typeof MutationObserver !== 'undefined' && shell
    ? new MutationObserver(() => { const n = shell.dataset.night === 'true'; if (n !== night) { night = n; queue(); } })
    : null;
  if (nightObserver) nightObserver.observe(shell, {attributes: true, attributeFilter: ['data-night']});

  return {
    kind: 'webgl',
    setActive(v) { active = v; if (v) resize(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } },
    update(crop, id, door, detail, seen, finished) {
      room = crop; object = id; exhibit = detail; found = seen; learned = finished;
      fridgeT = door ? 1 : 0;
      for (const k of Object.keys(roomGroups)) {
        const on = room === 'all' || room === k;
        roomGroups[k].visible = on;
        const li = Object.keys(rooms).indexOf(k);
        if (roomLights[li]) roomLights[li].visible = on;
      }
      if (camTargetKey(room, fridgeT, exhibit).key !== camKey) startTween();
      // selection ring at the chosen object's base
      if (id && spots[id]?.group) {
        const bb = new THREE.Box3().setFromObject(spots[id].group);
        pickRing.position.set((bb.min.x + bb.max.x) / 2, bb.min.y + .015, (bb.min.z + bb.max.z) / 2);
        const s = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2 + .18;
        pickRing.scale.setScalar(s / .4); pickRing.visible = true;
      } else pickRing.visible = false;
      queue();
    },
    snapshot() {
      return {yaw, pitch, room, object, fridge: !!fridgeT, active, night,
        animating: settling,
        calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
        markers: targetHits.map(({id, x, y, w, h}) => ({id, x, y, w, h})),
        objects: Object.entries(spots).filter(([, P]) => P.group && (room === 'all' || P.key === room)).map(([id, P]) => {
          const bb = new THREE.Box3().setFromObject(P.group); const c = bb.getCenter(new THREE.Vector3()); const s = project([c.x, c.y, c.z]);
          return {id, x: s[0], y: s[1]};
        })};
    }
  };
                                                          }
