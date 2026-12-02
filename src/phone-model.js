// The handset is built in millimetres. Its glass and the HTML screen share a camera.
const phoneSize = { width: 72, height: 148, screenZ: 4.28, eye: 490 };

const tabletSize = { width: 240, height: 184, screenZ: 2.92 };

function buildPhoneMesh(model) {
  const vertices = [];
  const indices = [];
  // sRGB, metallic, roughness and an optional surface treatment.
  const metal = [0.61, 0.63, 0.65, 0.94, 0.27, 1];
  const polished = [0.65, 0.67, 0.71, 0.96, 0.17, 0];
  const graphite = [0.29, 0.3, 0.32, 0.46, 0.54, 2];
  const island = [0.22, 0.23, 0.25, 0.58, 0.36, 5];
  const glass = [0.036, 0.041, 0.054, 0.12, 0.2, 6];
  const gasket = [0.078, 0.081, 0.093, 0.14, 0.58, 0];
  const antenna = [0.29, 0.29, 0.3, 0.16, 0.71, 0];
  const barrel = [0.28, 0.29, 0.33, 0.9, 0.22, 0];
  const optic = [0.035, 0.045, 0.067, 0.32, 0.12, 3];
  const flash = [0.85, 0.8, 0.69, 0.15, 0.35, 4];
  const sensor = [0.052, 0.046, 0.063, 0.3, 0.32, 0];
  const dark = [0.019, 0.023, 0.031, 0.02, 0.87, 0];
  const faces = {
    front: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    rear: [
      [-1, 0, 0],
      [0, 1, 0],
      [0, 0, -1],
    ],
    right: [
      [0, 0, -1],
      [0, 1, 0],
      [1, 0, 0],
    ],
    left: [
      [0, 0, 1],
      [0, 1, 0],
      [-1, 0, 0],
    ],
    bottom: [
      [1, 0, 0],
      [0, 0, 1],
      [0, -1, 0],
    ],
  };

  // Flat sections join circular arcs with a continuous normal. Bevels use the
  // same perimeter at several depths so a studio strip can travel around an edge.
  function solid(
    center,
    face,
    width,
    height,
    radius,
    depth,
    bevel,
    side,
    top = side,
  ) {
    const [u, v, n] = faces[face];
    const contour = [];
    const round =
      Math.abs(width - 2 * radius) < 0.001 && Math.abs(height - width) < 0.001;
    const steps = radius < 1 ? 6 : radius < 3 ? 10 : 24;
    for (let corner = 0; corner < 4; corner++) {
      const cx = (corner < 2 ? 1 : -1) * (width / 2 - radius);
      const cy =
        (corner === 1 || corner === 2 ? 1 : -1) * (height / 2 - radius);
      for (let k = 0; k <= steps; k++) {
        if (round && k === steps) continue;
        const a = ((-1 + corner + k / steps) * Math.PI) / 2;
        contour.push([cx, cy, Math.cos(a), Math.sin(a)]);
      }
    }
    function vertex(x, y, z, nx, ny, nz, material) {
      const index = vertices.length / 14;
      vertices.push(
        center[0] + x * u[0] + y * v[0] + z * n[0],
        center[1] + x * u[1] + y * v[1] + z * n[1],
        center[2] + x * u[2] + y * v[2] + z * n[2],
        nx * u[0] + ny * v[0] + nz * n[0],
        nx * u[1] + ny * v[1] + nz * n[1],
        nx * u[2] + ny * v[2] + nz * n[2],
        x / width + 0.5,
        y / height + 0.5,
        ...material,
      );
      return index;
    }
    function ring(inset, z, horizontal, vertical, material) {
      return contour.map(([cx, cy, dx, dy]) =>
        vertex(
          cx + dx * (radius - inset),
          cy + dy * (radius - inset),
          z,
          dx * horizontal,
          dy * horizontal,
          vertical,
          material,
        ),
      );
    }
    function join(first, second) {
      for (let i = 0; i < first.length; i++) {
        const next = (i + 1) % first.length;
        indices.push(
          first[i],
          first[next],
          second[i],
          second[i],
          first[next],
          second[next],
        );
      }
    }
    const edge = Math.min(bevel, depth * 0.48, radius * 0.8);
    const subdivisions = radius < 3 ? 3 : 7;
    let last;
    for (const upper of [false, true]) {
      for (let k = 0; k <= subdivisions; k++) {
        const a = ((k / subdivisions - (upper ? 0 : 1)) * Math.PI) / 2;
        const r = ring(
          edge * (1 - Math.cos(a)),
          (upper ? depth - edge : edge) + edge * Math.sin(a),
          Math.cos(a),
          Math.sin(a),
          side,
        );
        if (last) join(last, r);
        last = r;
      }
    }
    for (const upper of [false, true]) {
      const z = upper ? depth : 0,
        normal = upper ? 1 : -1;
      const edgeRing = ring(edge, z, 0, normal, top);
      const middle = vertex(0, 0, z, 0, 0, normal, top);
      for (let i = 0; i < edgeRing.length; i++) {
        const next = (i + 1) % edgeRing.length;
        indices.push(
          middle,
          edgeRing[upper ? i : next],
          edgeRing[upper ? next : i],
        );
      }
    }
  }
  function disc(x, y, z, face, radius, depth, bevel, material, cap = material) {
    solid(
      [x, y, z],
      face,
      radius * 2,
      radius * 2,
      radius,
      depth,
      bevel,
      material,
      cap,
    );
  }

  function mesh() {
    return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
  }
  if (model === "tablet") {
    const { width, height } = tabletSize;
    solid([0, 0, -2.72], "front", width, height, 7.9, 5.44, .68, metal);
    solid([0, 0, 2.56], "front", width - .42, height - .42, 7.7, .27, .12, polished);
    solid([0, 0, 2.75], "front", width - 1.1, height - 1.1, 7.45, .16, .07, gasket, glass);
    solid([0, 0, -2.68], "rear", width - .6, height - .6, 7.6, .12, .05, metal, graphite);
    const cameraX = width / 2 - 12.5, cameraY = height / 2 - 12.5;
    solid([cameraX, cameraY, -2.7], "rear", 16.3, 16.3, 4.4, 1.18, .42, gasket, island);
    disc(cameraX, cameraY, -3.84, "rear", 5.36, 1.35, .37, barrel);
    disc(cameraX, cameraY, -5.13, "rear", 4.99, .22, .1, polished);
    disc(cameraX, cameraY, -5.33, "rear", 4.66, .09, .04, gasket, optic);
    disc(cameraX - 6, cameraY - 6.05, -3.85, "rear", .57, .08, .03, dark);
    disc(0, height / 2 - 4.65, 2.91, "front", .72, .03, .012, gasket, sensor);
    // The short edges carry the speakers and USB-C. Three contact pins sit on the back.
    for (const side of ["left", "right"]) {
      const x = (side === "left" ? -1 : 1) * (width / 2 + .01);
      for (const group of [-49, 49]) {
        for (let hole = -3; hole <= 3; hole++) disc(x, group + hole * 2.6, 0, side, .67, .045, .016, dark);
      }
    }
    solid([-width / 2 - .03, 0, 0], "left", 2.22, 8.6, 1, .05, .02, gasket, dark);
    for (const y of [-3.6, 0, 3.6]) disc(-width / 2 + 11, y, -2.8, "rear", 1.02, .05, .018, gasket, polished);
    for (const y of [57, 69]) solid([width / 2 - .03, y, 0], "right", 2.1, 8.6, .85, .55, .24, metal);
    return mesh();
  }
  solid([0, 0, -3.75], "front", 72, 148, 10.55, 7.5, 1.14, metal);
  solid([0, 0, 3.52], "front", 71.47, 147.47, 10.36, 0.34, 0.15, polished);
  solid([0, 0, -3.52], "rear", 71.46, 147.46, 10.36, 0.34, 0.15, polished);
  solid([0, 0, 3.7], "front", 71.1, 147.1, 10.28, 0.54, 0.25, glass);
  solid([0, 0, -3.69], "rear", 71.15, 147.15, 10.28, 0.47, 0.21, graphite);
  solid([14.5, 49.6, -4.08], "rear", 35.9, 40.3, 8, 1.95, 0.91, island);
  for (const [x, y] of [
    [21.7, 59.6],
    [21.7, 39.9],
    [5.3, 49.5],
  ]) {
    disc(x, y, -5.9, "rear", 7.85, 0.5, 0.23, gasket);
    disc(x, y, -6.33, "rear", 7.6, 1.35, 0.43, barrel);
    disc(x, y, -7.6, "rear", 7.13, 0.29, 0.13, polished);
    disc(x, y, -7.85, "rear", 6.72, 0.25, 0.11, gasket, optic);
  }
  disc(4.65, 63.5, -5.97, "rear", 2.55, 0.24, 0.1, polished);
  disc(4.65, 63.5, -6.16, "rear", 2.24, 0.15, 0.05, flash);
  disc(5.08, 37.0, -5.99, "rear", 2.12, 0.17, 0.07, gasket, sensor);
  disc(0.53, 40.4, -6.0, "rear", 0.54, 0.12, 0.035, dark);
  // Button well and machined cap are separate pieces with different roughness.
  for (const [side, y, length] of [
    ["left", 41.1, 5.3],
    ["left", 26.9, 10.0],
    ["left", 13.4, 10.0],
    ["right", 22, 15.5],
  ]) {
    const sign = side === "right" ? 1 : -1;
    solid(
      [sign * 35.96, y, 0],
      side,
      2.66,
      length + 0.63,
      1.22,
      0.2,
      0.06,
      gasket,
    );
    solid([sign * 36.1, y, 0], side, 2.21, length, 1.0, 0.57, 0.26, metal);
  }
  for (const side of ["left", "right"]) {
    const x = side === "left" ? -36.012 : 36.012;
    for (const y of [-50.3, 50.3])
      solid([x, y, 0], side, 5.75, 0.91, 0.22, 0.035, 0.012, antenna);
  }
  solid([0, -74.015, 0], "bottom", 9.1, 2.77, 1.34, 0.07, 0.026, barrel);
  solid([0, -74.075, 0], "bottom", 8.48, 2.28, 1.12, 0.06, 0.02, dark);
  solid([0, -74.13, -0.04], "bottom", 6.0, 0.53, 0.23, 0.035, 0.014, graphite);
  for (const sign of [-1, 1]) {
    disc(sign * 7.4, -74.02, 0, "bottom", 0.52, 0.06, 0.02, barrel, dark);
    for (let i = 0; i < 5; i++)
      disc(
        sign * (11.2 + i * 2.15),
        -74.02,
        0,
        "bottom",
        0.62,
        0.05,
        0.018,
        dark,
      );
  }
  return mesh();
}

// An analytic studio environment gives the curved steel, glass and lens collars
// angle-dependent reflections without a network texture or a scene library.
function makePhoneRenderer(canvas, invalidate, model = "handset") {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: true,
    depth: true,
    premultipliedAlpha: true,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const vertexSource = `
    attribute vec3 aPosition, aNormal, aColor, aFinish;
    attribute vec2 aUv;
    uniform mat3 uRotation;
    uniform vec2 uScale, uOffset;
    uniform float uEye;
    varying vec3 vNormal,vPoint,vColor,vFinish;
    varying vec2 vUv,vLocal;
    void main(){
      vPoint=uRotation*aPosition;
      vNormal=uRotation*aNormal;
      vColor=aColor;vFinish=aFinish;vUv=aUv;vLocal=aPosition.xy;
      float w=1.0-vPoint.z/uEye;
      gl_Position=vec4(vPoint.xy*uScale+uOffset*w,-vPoint.z*.005,w);
    }`;
  const gradients = gl.getExtension("OES_standard_derivatives");
  const fragmentSource = `${gradients ? "#extension GL_OES_standard_derivatives : enable\n#define PHONE_GRADIENTS 1" : ""}
    ${model === "tablet" ? "#define TABLET_BODY" : ""}
    precision highp float;
    varying vec3 vNormal,vPoint,vColor,vFinish;
    varying vec2 vUv,vLocal;
    uniform float uEye;
    uniform sampler2D uFinishMap;
    uniform float uPhoto;
    float strip(vec3 r,vec3 direction,vec2 size,float feather) {
      vec3 n=normalize(direction);
      vec3 right=normalize(cross(vec3(0.,1.,0.),n));
      vec3 up=cross(n,right);
      float facing=dot(r,n);
      vec2 d=abs(vec2(dot(r,right),dot(r,up))/max(.08,facing))-size;
      return smoothstep(.04,.24,facing)*(1.-smoothstep(-feather,feather,max(d.x,d.y)));
    }
    vec3 studio(vec3 r,vec3 point,float rough){
      float f=.035+rough*.40;
      vec3 light=mix(vec3(.11,.13,.17),vec3(.55,.57,.62),r.y*.5+.5);
      light+=vec3(2.8,3.0,3.2)*strip(r,vec3(-132.,45.,109.)-point,vec2(.17,.93),f);
      light+=vec3(1.9,1.82,1.76)*strip(r,vec3(143.,28.,81.)-point,vec2(.24,1.1),f);
      light+=vec3(1.65,1.80,2.00)*strip(r,vec3(13.,128.,74.)-point,vec2(1.45,.16),f);
      light+=vec3(.70,.82,.98)*strip(r,vec3(-81.,-57.,-122.)-point,vec2(.34,.74),f);
      light+=vec3(.49,.53,.60)*strip(r,vec3(-43.,75.,157.)-point,vec2(.41,.62),.24+rough*.32);
      return light;
    }
    float roundedBox(vec2 p,vec2 halfSize,float radius){
      vec2 q=abs(p)-halfSize+radius;
      return length(max(q,0.))+min(max(q.x,q.y),0.)-radius;
    }
    void main(){
      vec3 normal=normalize(vNormal);
      vec3 view=normalize(vec3(0.,0.,uEye)-vPoint);
      float nv=clamp(dot(normal,view),0.,1.);
      float metal=vFinish.x,rough=vFinish.y,kind=vFinish.z;
      float grainDetail=1.;
      #ifdef PHONE_GRADIENTS
        // Broaden a strip reflection when the normal turns within one pixel.
        vec3 dx=dFdx(normal),dy=dFdy(normal);
        float variance=min(.13, .8*(dot(dx,dx)+dot(dy,dy)));
        rough=sqrt(rough*rough+variance);
        vec2 grainsPerPixel=fwidth(vUv)*vec2(330.,670.);
        grainDetail=1.-smoothstep(.45,1.25,max(grainsPerPixel.x,grainsPerPixel.y));
      #endif
      vec3 base=pow(vColor,vec3(2.2));
      vec3 reflected=reflect(-view,normal);
      float key=max(0.,dot(normal,normalize(vec3(-.64,.61,.70))));
      float fill=max(0.,dot(normal,normalize(vec3(.85,.32,-.53))));
      vec3 f0=mix(vec3(.045),base,metal);
      vec3 fresnel=f0+(1.-f0)*pow(1.-nv,5.);
      vec3 col=base*(1.-.84*metal)*(.48+.69*key+.29*fill);
      col+=studio(reflected,vPoint,rough)*fresnel*(1.-rough*.36);
      if(kind>.5 && kind<2.5){
        float texture=fract(sin(dot(floor(vUv*vec2(330.,670.)),vec2(12.9898,78.233)))*43758.5453)-.5;
        col*=1.+texture*grainDetail*(kind>1.5?.028:.015);
      }
      if(kind>.5 && kind<1.5){
        // A narrow kick from the ribbon separates the brushed sidewall from the
        // two mirror-cut shoulders as the case turns through the light.
        float rim=strip(reflected,vec3(-95.,32.,-81.)-vPoint,vec2(.11,1.14),.12);
        col+=vec3(.11,.18,.22)*rim*(.25+.75*(1.-nv));
      }
      vec2 paper=vec2(vUv.x,1.-vUv.y);
      if(kind>1.5 && kind<2.5) {
        vec3 satin=pow(texture2D(uFinishMap,vec2(.003+.493*paper.x,.003+.994*paper.y)).rgb,vec3(2.2));
        float gradient=.80+.29*vUv.y-.08*vUv.x;
        col=mix(col*gradient,satin*(.93+.26*key)+studio(reflected,vPoint,.66)*.025,uPhoto*.84);
        #ifdef TABLET_BODY
          vec2 stamp=vec2(vLocal.y,-vLocal.x)/34.+.5;
          float edge=roundedBox(vLocal-vec2(107.5,79.5),vec2(8.15),4.4);
        #else
          vec2 stamp=vec2(-vLocal.x,1.4-vLocal.y)/16.2+.5;
          float edge=roundedBox(vLocal-vec2(14.6,48.55),vec2(17.95,20.15),7.5);
        #endif
        if(min(stamp.x,stamp.y)>0. && max(stamp.x,stamp.y)<1.){
          float ink=texture2D(uFinishMap,(vec2(384.,256.)+stamp*128.)/512.).r*uPhoto;
          vec3 polished=col*.60+studio(reflected,vPoint,.22)*.024;
          col=mix(col,polished,ink);
        }
        col*=1.-.38*exp(-max(edge,0.)*.49);
      }
      if(kind>2.5 && kind<3.5){
        vec2 uv=(vUv-.5)*2.;
        float radius=length(uv);
        vec2 pupil=uv+vec2(normal.x,normal.y)*.12;
        float aperture=length(pupil);
        col=vec3(.010,.012,.022)+vec3(.007,.006,.010)*smoothstep(.38,.91,radius);
        col*=.32+.68*smoothstep(.30,.59,aperture);
        col+=vec3(.045,.043,.063)*(1.-smoothstep(.012,.037,abs(radius-.86)));
        col+=vec3(.018,.025,.047)*(1.-smoothstep(.012,.034,abs(aperture-.55)));
        vec2 coating=uv-vec2(-.28,.33)-vec2(normal.x,normal.y)*.24;
        col+=vec3(.079,.050,.20)*exp(-17.*dot(coating*vec2(.85,1.6),coating*vec2(.85,1.6)));
        vec2 glint=uv-vec2(.31,-.22)+vec2(normal.x,normal.y)*.30;
        col+=vec3(.018,.070,.085)*exp(-24.*dot(glint,glint));
        vec2 tile=vLocal.x<13.?vec2(256.,128.):vLocal.y>50.?vec2(256.,0.):vec2(384.,0.);
        vec2 opticUv=clamp(paper+vec2(normal.x,-normal.y)*.039*max(0.,1.-radius),.006,.994);
        vec3 element=pow(texture2D(uFinishMap,(tile+opticUv*128.)/512.).rgb,vec3(2.2));
        col=mix(col,element*(.82+.27*key)+col*.13,uPhoto*.92);
        vec3 curved=normalize(normal+vec3(uv*.18,0.));
        col+=studio(reflect(-view,curved),vPoint,.16)*(.014+.12*pow(1.-nv,3.));
      }
      if(kind>3.5 && kind<4.5){
        vec2 xy=vUv-.5;
        col*=.82+.18*smoothstep(.01,.12,min(abs(xy.x),abs(xy.y)));
        vec3 lamp=pow(texture2D(uFinishMap,(vec2(384.,128.)+paper*64.)/512.).rgb,vec3(2.2));
        col=mix(col,lamp*(.87+.22*key),uPhoto*.83);
      }
      if(kind>4.5 && kind<5.5){
        float d=min(length(vLocal-vec2(21.7,58.8)),min(length(vLocal-vec2(21.7,39.2)),length(vLocal-vec2(5.3,48.8))))-7.55;
        col*=1.-.36*exp(-max(0.,d)*.82);
      }
      if(kind>5.5)col=mix(vec3(.002,.0028,.0034),col,.19+.70*pow(1.-nv,3.));
      gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(1./2.2)),1.);
    }`;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      return null;
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const mesh = buildPhoneMesh(model);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
  for (const [name, size, offset] of [
    ["aPosition", 3, 0],
    ["aNormal", 3, 3],
    ["aUv", 2, 6],
    ["aColor", 3, 8],
    ["aFinish", 3, 11],
  ]) {
    const loc = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 14 * 4, offset * 4);
  }
  const elements = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
  const rotation = gl.getUniformLocation(program, "uRotation"),
    scale = gl.getUniformLocation(program, "uScale"),
    offset = gl.getUniformLocation(program, "uOffset");
  gl.uniform1f(gl.getUniformLocation(program, "uEye"), phoneSize.eye);
  const image = new Image();
  const finishTexture = gl.createTexture();
  const anisotropy =
    gl.getExtension("EXT_texture_filter_anisotropic") ||
    gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
  const sampleCount = gl.getParameter(gl.SAMPLES);
  const maxSize = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, finishTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([0, 0, 0, 255]),
  );
  gl.uniform1i(gl.getUniformLocation(program, "uFinishMap"), 0);
  image.onload = () => {
    if (gl.isContextLost()) return;
    gl.bindTexture(gl.TEXTURE_2D, finishTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    if (anisotropy)
      gl.texParameterf(
        gl.TEXTURE_2D,
        anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
        Math.min(8, gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
      );
    gl.uniform1f(gl.getUniformLocation(program, "uPhoto"), 1);
    invalidate();
  };
  image.src = "__PHONE_FINISH__";
  const triangleIndices = mesh.indices.length;
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.clearColor(0, 0, 0, 0);
  return {
    resize(width, height, unit) {
      // Resolve the silhouette above display resolution. Only the metal is
      // supersampled. The separate HTML glass keeps native text legible.
      const display = window.devicePixelRatio || 1;
      const pixels = Math.min(
        Math.max(1.8, display * (sampleCount >= 4 ? 1.35 : 1.65)),
        3.5,
        Math.sqrt((model === "handset" ? 3200000 : 1400000) / (width * height)),
        maxSize / Math.max(width, height),
      );
      canvas.width = Math.max(1, Math.round(width * pixels));
      canvas.height = Math.max(1, Math.round(height * pixels));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(scale, (2 * unit) / width, (2 * unit) / height);
    },
    draw(matrix, x, y) {
      gl.uniformMatrix3fv(rotation, false, matrix);
      gl.uniform2f(offset, x, y);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, triangleIndices, gl.UNSIGNED_SHORT, 0);
    },
  };
}

const phoneFront = [0, 0, 0, 1];

// Compose a screen-space turn with the current orientation. No axis has an end stop.
function turnPhone(q, x, y, z) {
  const angle = Math.hypot(x, y, z);
  if (!angle) return q;
  const scale = Math.sin(angle / 2) / angle,
    c = Math.cos(angle / 2);
  x *= scale;
  y *= scale;
  z *= scale;
  const [a, b, d, w] = q;
  return [
    c * a + w * x + y * d - z * b,
    c * b + w * y + z * a - x * d,
    c * d + w * z + x * b - y * a,
    c * w - x * a - y * b - z * d,
  ];
}

function alignPhone(q, goal, step) {
  const dot = q.reduce((sum, v, i) => sum + v * goal[i], 0);
  if (Math.abs(dot) > 0.999997 || step >= 1) return goal;
  const angle = Math.acos(Math.min(1, Math.abs(dot)));
  const scale = Math.sin(angle);
  const a = Math.sin((1 - step) * angle) / scale;
  const b = (Math.sign(dot || 1) * Math.sin(step * angle)) / scale;
  return q.map((v, i) => a * v + b * goal[i]);
}

function phoneMatrix([x, y, z, w]) {
  return new Float32Array([
    1 - 2 * (y * y + z * z),
    2 * (x * y + w * z),
    2 * (x * z - w * y),
    2 * (x * y - w * z),
    1 - 2 * (x * x + z * z),
    2 * (y * z + w * x),
    2 * (x * z + w * y),
    2 * (y * z - w * x),
    1 - 2 * (x * x + y * y),
  ]);
}

// Reflect Y so the HTML glass and the millimetre mesh share a projection.
function glassProjection(m, unit) {
  const css = [m[0], -m[1], m[2], 0, -m[3], m[4], -m[5], 0,
    m[6], -m[7], m[8], 0, 0, 0, 0, 1];
  return "perspective(" + phoneSize.eye * unit + "px) matrix3d(" + css.join(",") + ")";
}

// The handsets share a resting orbit. Each axis has its own period, so the
// reflection turns across the glass without tracing the same small circle.
function phoneIdleMotion(t) {
  return {
    x: .89 * Math.sin(.64 * t) + .31 * Math.sin(1.06 * t),
    y: -1.42 * Math.sin(.89 * t) - .50 * Math.sin(.36 * t),
    pitch: .034 * Math.sin(.76 * t),
    yaw: .057 * Math.sin(.59 * t) + .022 * Math.sin(.94 * t),
    roll: .011 * Math.sin(.53 * t),
  };
}
function lightPhoneGlass(plane, matrix) {
  plane.style.setProperty("--glass-position", (52 + matrix[6] * 43).toFixed(2) + "%");
  plane.style.setProperty("--glass-light", (.1 + .24 * (1 - Math.abs(matrix[8]))).toFixed(3));
}

function mountPhoneModel(dock) {
  const handset = dock.querySelector(".phone-demo");
  const plane = handset.querySelector(".phone-orbit");
  const canvas = handset.querySelector(".phone-metal");
  const finish = dock.closest("[data-panel]");
  const shadow = dock.querySelector(".phone-shadow");
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  let renderer,
    tried = false,
    inViewport = false,
    frame = 0,
    last,
    phase = 0;
  let width = 0,
    height = 0,
    unit = 0,
    geometryDirty = true;
  const grip = handset.querySelector(".phone-grip");
  let drag,
    target,
    pose = phoneFront,
    speed = [0, 0, 0],
    returnIn = 0;
  let px = 0,
    py = 0,
    vx = 0,
    vy = 0,
    hover = 1,
    wide = 0;
  let span = 0,
    wideTarget = 0,
    keyed = false;

  function describe(q) {
    const m = phoneMatrix(q);
    const degrees = Math.round((Math.atan2(m[6], m[8]) * 180) / Math.PI);
    dock.setAttribute("aria-valuenow", degrees);
    dock.setAttribute(
      "aria-valuetext",
      m[8] > 0.94
        ? "Front"
        : m[8] < -0.94
          ? "Back"
          : Math.abs(degrees) + " degrees " + (degrees < 0 ? "left" : "right"),
    );
  }
  function visible() {
    return (
      dock.isConnected && inViewport &&
      !document.hidden &&
      (!document.documentElement.classList.contains("motion") ||
        finish.hasAttribute("data-in-view"))
    );
  }
  function request() {
    if (!frame && visible()) frame = requestAnimationFrame(paint);
  }
  function viewChanged() {
    if (visible()) request();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
      last = undefined;
    }
  }
  // A closed CSS rim keeps drag usable after GPU context loss or when WebGL is disabled.
  function fallbackRim() {
    const rim = handset.querySelector(".case-edge");
    if (!(unit > 0)) return;
    const depth = phoneSize.screenZ * 2 * unit,
      radius = 10.55 * unit;
    const w = handset.clientWidth,
      h = handset.clientHeight;
    const vertices = [];
    for (const [cx, cy, a] of [
      [w - radius, radius, -90],
      [w - radius, h - radius, 0],
      [radius, h - radius, 90],
      [radius, radius, 180],
    ]) {
      for (let i = 0; i <= 8; i++) {
        const angle = ((a + (i * 90) / 8) * Math.PI) / 180;
        vertices.push([
          cx + radius * Math.cos(angle),
          cy + radius * Math.sin(angle),
        ]);
      }
    }
    const wall = document.createDocumentFragment();
    vertices.forEach(([x, y], i) => {
      const [endX, endY] = vertices[(i + 1) % vertices.length],
        dx = endX - x,
        dy = endY - y;
      const angle = Math.atan2(dy, dx);
      const strip = document.createElement("i");
      const light = Math.round(67 + 39 * Math.cos(angle - 0.59));
      Object.assign(strip.style, {
        left: (x + endX) / 2 + "px",
        top: (y + endY) / 2 + "px",
        width: Math.hypot(dx, dy) + 0.9 + "px",
        height: depth + 0.6 + "px",
        backgroundColor:
          "rgb(" + light + " " + (light + 3) + " " + (light + 8) + ")",
        transform:
          "translate(-50%,-50%) rotateZ(" + angle + "rad) rotateX(90deg)",
      });
      wall.append(strip);
    });
    rim.replaceChildren(wall);
  }
  function paint(now) {
    frame = 0;
    if (!visible()) {
      last = undefined;
      return;
    }
    if (!tried) {
      tried = true;
      renderer = makePhoneRenderer(canvas, request);
      // The photographic front and back also work when the browser has no GPU context.
      dock.toggleAttribute("data-metal", Boolean(renderer));
      geometryDirty = true;
    }
    if (geometryDirty) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      unit = handset.clientWidth / phoneSize.width;
      if (!width || !height || !unit) return;
      const layoutWidth = finish.querySelector(".finish-layout").clientWidth;
      span = innerWidth <= 760 ? layoutWidth : layoutWidth * 0.5;
      if (renderer) renderer.resize(width, height, unit);
      else fallbackRim();
      geometryDirty = false;
    }
    const free = motion.matches;
    const spinning = Math.hypot(...speed);
    const wideGoal = wideTarget;
    const responding =
      !!drag ||
      !!target ||
      spinning > 0 ||
      returnIn > 0 ||
      Math.abs(wide - wideGoal) > 0.001 ||
      Math.abs(px) + Math.abs(py) + Math.abs(vx) + Math.abs(vy) > 0.01;
    if (!responding && last !== undefined && now - last < 31) {
      request();
      return;
    }
    const dt = last === undefined ? 0 : Math.min(0.055, (now - last) / 1000);
    last = now;
    if (!drag) {
      if (!free) {
        speed = [0, 0, 0];
        vx = vy = px = py = 0;
        returnIn = 0;
      } else if (spinning > 0) {
        const friction = Math.exp(-1.64 * dt);
        const travel = (1 - friction) / 1.64;
        pose = turnPhone(pose, ...speed.map((v) => v * travel));
        speed =
          spinning * friction < 0.2
            ? [0, 0, 0]
            : speed.map((v) => v * friction);
      } else if (returnIn > 0) {
        returnIn = Math.max(0, returnIn - dt);
        if (!returnIn) target = phoneFront;
      }
      if (target) {
        pose = alignPhone(pose, target, free ? 1 - Math.exp(-4.75 * dt) : 1);
        if (pose === target) {
          target = null;
          describe(pose);
        }
      }
      // Exact critically damped translation keeps a fast throw inside its light.
      const spring = 6.7,
        decay = Math.exp(-spring * dt);
      const ax = vx + spring * px,
        ay = vy + spring * py;
      vx = (vx - spring * ax * dt) * decay;
      vy = (vy - spring * ay * dt) * decay;
      px = (px + ax * dt) * decay;
      py = (py + ay * dt) * decay;
    }
    const canDrift =
      free && !drag && !keyed && !spinning && !returnIn && !target;
    hover += ((canDrift ? 1 : 0) - hover) * (free ? 1 - Math.exp(-6 * dt) : 1);
    wide += (wideGoal - wide) * (free ? 1 - Math.exp(-4.2 * dt) : 1);
    if (Math.abs(wideGoal - wide) < 0.0008) wide = wideGoal;
    if (free) phase += dt;
    const idle = phoneIdleMotion(phase);
    const dx = (px + idle.x * hover) * unit;
    const landscapeLift = innerWidth <= 760 ? wide * 7 * unit : 0;
    const dy = (py + idle.y * hover) * unit - landscapeLift;
    const resting = turnPhone(phoneFront, idle.pitch * hover, idle.yaw * hover,
      (wide * Math.PI) / 2 + idle.roll * hover);
    // Hand turns are in the visitor's coordinate system, including in landscape.
    const [rx, ry, rz, rw] = resting;
    const [x, y, z, w] = pose;
    const m = phoneMatrix([
      w * rx + x * rw + y * rz - z * ry,
      w * ry + y * rw + z * rx - x * rz,
      w * rz + z * rw + x * ry - y * rx,
      w * rw - x * rx - y * ry - z * rz,
    ]);
    const projectedWidth =
      (Math.abs(m[0]) * 72 + Math.abs(m[3]) * 148 + Math.abs(m[6]) * 14) * unit;
    const projectedHeight =
      (Math.abs(m[1]) * 72 + Math.abs(m[4]) * 148 + Math.abs(m[7]) * 14) * unit;
    const fit = Math.min(
      1,
      (span - 2 * Math.abs(dx) - 8) / Math.max(projectedWidth, 1),
    );
    handset.style.transform =
      "translate3d(" +
      dx.toFixed(2) +
      "px," +
      dy.toFixed(2) +
      "px,0) scale(" +
      fit.toFixed(4) +
      ")";
    grip.style.transform =
      "translate(-50%,-50%) scale(" +
      Math.max(0.26, projectedWidth / (unit * 72)).toFixed(4) +
      "," +
      Math.max(0.13, projectedHeight / (unit * 148)).toFixed(4) +
      ")";
    renderer?.draw(m, 0, 0);
    plane.style.transform = glassProjection(m, unit);
    plane.style.setProperty(
      "--screen-z",
      (phoneSize.screenZ * unit).toFixed(3) + "px",
    );
    lightPhoneGlass(plane, m);
    if (renderer)
      plane.style.visibility =
        m[8] > phoneSize.screenZ / phoneSize.eye ? "visible" : "hidden";
    else plane.style.removeProperty("visibility");
    dock.style.setProperty(
      "--label-light",
      String(Math.max(0, Math.min(1, (m[8] - 0.42) * 2.2))),
    );
    const clearance = unit * 74 - (projectedHeight * fit) / 2;
    shadow.style.transform =
      "translate(" +
      (0.45 * dx).toFixed(2) +
      "px," +
      (-clearance + 0.2 * dy).toFixed(2) +
      "px) scaleX(" +
      Math.max(
        0.45,
        Math.min(1.7, (projectedWidth * fit) / (72 * unit)),
      ).toFixed(3) +
      ")";
    shadow.style.opacity = String(
      Math.max(0.18, Math.min(0.78, 0.54 + dy / (unit * 70))),
    );
    dock.style.setProperty(
      "--caption-rise",
      (
        -landscapeLift -
        wide * (74 * unit - 36 * unit * Math.min(1, (span - 8) / (148 * unit)))
      ).toFixed(2) + "px",
    );
    if (free || target || Math.abs(wideGoal - wide) > 0.001) request();
    else last = undefined;
  }
  new ResizeObserver(() => {
    geometryDirty = true;
    request();
  }).observe(handset);
  new IntersectionObserver(([entry]) => {
    inViewport = entry.isIntersecting;
    viewChanged();
  }).observe(dock);
  const watchView = new MutationObserver(viewChanged);
  watchView.observe(finish, {
    attributes: true,
    attributeFilter: ["data-in-view"],
  });
  watchView.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  document.addEventListener("visibilitychange", viewChanged);
  motion.addEventListener("change", viewChanged);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    renderer = null;
    geometryDirty = true;
    dock.removeAttribute("data-metal");
    request();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    tried = false;
    request();
  });
  dock.tabIndex = 0;
  dock.setAttribute("role", "slider");
  for (const [name, value] of Object.entries({
    label: "Rotate iPhone",
    describedby: "rotation-help",
    valuemin: "-180",
    valuemax: "180",
  }))
    dock.setAttribute("aria-" + name, value);
  describe(pose);
  function stopSpin() {
    speed = [0, 0, 0];
    target = null;
    returnIn = 0;
    keyed = false;
  }
  grip.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || !unit) return;
    stopSpin();
    const box = grip.getBoundingClientRect();
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      t: event.timeStamp,
      lastMove: 0,
      mx: px,
      my: py,
      u: clamp(((event.clientX - box.left) / box.width) * 2 - 1, -1, 1),
      v: clamp(((event.clientY - box.top) / box.height) * 2 - 1, -1, 1),
      history: [],
    };
    vx = vy = 0;
    grip.setPointerCapture(event.pointerId);
    dock.dataset.dragging = "";
    event.preventDefault();
    request();
  });
  function sample(event) {
    const dx = event.clientX - drag.x,
      dy = event.clientY - drag.y;
    if (!dx && !dy) return;
    const k = 3.55 / (72 * unit);
    const turn = [
      -dy * k * 0.93,
      dx * k,
      (drag.v * dx - drag.u * dy) * k * 0.5,
    ];
    pose = turnPhone(pose, ...turn);
    const timestamp = event.timeStamp;
    drag.history.push({
      from: Math.max(drag.t, timestamp - 80),
      to: timestamp,
      turn,
      dx,
      dy,
    });
    drag.history = drag.history.filter((s) => timestamp - s.to < 85);
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.t = timestamp;
    drag.lastMove = timestamp;
    drag.mx += (dx / unit) * 0.38;
    drag.my += (dy / unit) * 0.32;
    px = 16 * Math.tanh(drag.mx / 16);
    py = 9 * Math.tanh(drag.my / 9);
  }
  grip.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    for (const point of event.getCoalescedEvents?.() || []) sample(point);
    sample(event);
    request();
  });
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    if (event.type === "pointerup") sample(event);
    if (
      motion.matches &&
      event.type === "pointerup" &&
      event.timeStamp - drag.lastMove < 95 &&
      drag.history.length
    ) {
      const dt = Math.max(
        0.023,
        (event.timeStamp - drag.history[0].from) / 1000,
      );
      const turns = [0, 0, 0];
      let sx = 0,
        sy = 0;
      for (const step of drag.history) {
        for (let i = 0; i < 3; i++) turns[i] += step.turn[i];
        sx += step.dx;
        sy += step.dy;
      }
      const rate = Math.hypot(...turns) / dt;
      if (rate > 0.6)
        speed = turns.map((v) => (v / dt) * Math.min(1, 21 / rate));
      vx = clamp((sx / unit / dt) * 0.32, -81, 81);
      vy = clamp((sy / unit / dt) * 0.27, -48, 48);
    }
    returnIn = motion.matches ? (Math.hypot(...speed) > 0.6 ? 0.76 : 2.4) : 0;
    drag = null;
    delete dock.dataset.dragging;
    describe(pose);
    request();
  }
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    grip.addEventListener(event, release);
  dock.addEventListener("dragstart", (e) => e.preventDefault());
  dock.addEventListener("keydown", (event) => {
    const step = Math.PI / 9;
    const turns = {
      ArrowLeft: [0, -step, 0],
      ArrowRight: [0, step, 0],
      ArrowUp: [step, 0, 0],
      ArrowDown: [-step, 0, 0],
    };
    if (!(event.key in turns) && event.key !== "Home" && event.key !== "Escape")
      return;
    event.preventDefault();
    const previous = target || pose;
    stopSpin();
    keyed = true;
    target = turns[event.key]
      ? turnPhone(previous, ...turns[event.key])
      : phoneFront;
    describe(target);
    request();
  });
  dock.addEventListener("blur", () => {
    if (keyed) {
      keyed = false;
      target = phoneFront;
      request();
    }
  });
  return {
    landscape(value) {
      wideTarget = value ? 1 : 0;
      request();
    },
    reset() {
      if (drag && grip.hasPointerCapture(drag.id))
        grip.releasePointerCapture(drag.id);
      drag = null;
      delete dock.dataset.dragging;
      stopSpin();
      pose = phoneFront;
      wide = wideTarget = px = py = vx = vy = 0;
      describe(pose);
      request();
    },
  };
}
